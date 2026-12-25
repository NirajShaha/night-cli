import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  convertToModelMessages,
  streamText,
  validateUIMessages,
  type InferUITools,
  type LanguageModelUsage,
  type UIMessage,
} from "ai";
import { db } from "@nightcli/database/client";
import type { Prisma } from "@nightcli/database";
import { 
  getToolContracts, 
  modeSchema, 
  type ModeType, 
  type ToolContracts
} from "@nightcli/shared";
import { buildSystemPrompt } from "../system-prompt";
import type { AuthenticatedEnv } from "../middleware/require-auth";
import { requireCreditsBalance } from "../middleware/require-credits-balance";
import {
  chatDailyGlobalLimit,
  chatDailyUserLimit,
  chatRateLimit,
} from "../middleware/rate-limit";
import { calculateCreditsForUsage } from "../lib/credits";
import { ingestAiUsage } from "../lib/polar";
import { log, serializeError } from "../lib/logger";
import { captureException } from "../lib/sentry";
import {
  isChatModelConfigured,
  isSupportedChatModel,
  MODEL_UNAVAILABLE_MESSAGE,
  resolveChatModel,
} from "../lib/models";

type ChatMessageMetadata = {
  mode?: ModeType;
  model?: string;
  durationMs?: number;
  usage?: LanguageModelUsage;
  /** Credits billed for this reply (recorded when the stream finishes). */
  credits?: number;
};

type NightCliUIMessage = UIMessage<ChatMessageMetadata, never, InferUITools<ToolContracts>>;

// Input caps: keep one request from burning the shared free-tier AI quota.
const MAX_CHAT_MESSAGES = 100;
const MAX_CHAT_INPUT_CHARS = 200_000;

const submitSchema = z
  .object({
    id: z.string(),
    messages: z
      .array(
        z.custom<NightCliUIMessage>((value) => {
          return value != null && typeof value === "object" && "id" in value && "parts" in value;
        }),
      )
      .min(1)
      .max(MAX_CHAT_MESSAGES),
    mode: modeSchema,
    model: z.string().refine(isSupportedChatModel, "Unsupported model"),
  })
  .superRefine((value, ctx) => {
    if (JSON.stringify(value.messages).length > MAX_CHAT_INPUT_CHARS) {
      ctx.addIssue({ code: "custom", message: "Messages payload is too large" });
    }
  });

const submitValidator = zValidator("json", submitSchema, (result, c) => {
  if (!result.success) {
    return c.json({ error: "Invalid request body" }, 400);
  }
});

function hasPendingToolCalls(message: NightCliUIMessage) {
  return message.parts.some((part) => {
    if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
      const state = (part as { state?: string }).state;
      return state !== "output-available" && state !== "output-error";
    }

    return false;
  });
};

const app = new Hono<AuthenticatedEnv>()
  .post(
    "/",
    chatRateLimit,
    chatDailyUserLimit,
    chatDailyGlobalLimit,
    requireCreditsBalance,
    submitValidator,
    async (c) => {
      const userId = c.get("userId");
      const { id, messages, mode, model } = c.req.valid("json");

      if (!isChatModelConfigured(model)) {
        return c.json({ error: MODEL_UNAVAILABLE_MESSAGE }, 400);
      }

      const session = await db.session.findUnique({
        where: { id, userId },
      });

      if (!session) {
        return c.json({ error: "Session not found" }, 404);
      }

      const startTime = Date.now();
      const tools = getToolContracts(mode);
      const resolvedModel = resolveChatModel(model);
      const previousMessages = Array.isArray(session.messages)
        ? (session.messages as unknown as NightCliUIMessage[])
        : [];
      const mergedMessages = [...previousMessages];
      
      for (const message of messages) {
        const incomingMessage = {
          ...message,
          metadata: { ...message.metadata, mode, model },
        } satisfies NightCliUIMessage;

        const existingMessageIndex = mergedMessages.findIndex((m) => m.id === incomingMessage.id);

        if (existingMessageIndex === -1) {
          mergedMessages.push(incomingMessage);
        } else {
          mergedMessages[existingMessageIndex] = incomingMessage;
        }
      }

      const nextMessages = await validateUIMessages<NightCliUIMessage>({
        messages: mergedMessages,
        tools,
      });
      const modelMessages = await convertToModelMessages(nextMessages, { tools });

      const result = streamText({
        model: resolvedModel.model,
        system: buildSystemPrompt({ mode }),
        messages: modelMessages,
        tools,
        providerOptions: resolvedModel.providerOptions,
      });

      return result.toUIMessageStreamResponse<NightCliUIMessage>({
        originalMessages: nextMessages,
        // Give every assistant reply a real id so stored transcripts and keys
        // stay unique (the AI SDK otherwise leaves it as "").
        generateMessageId: () => crypto.randomUUID(),
        messageMetadata({ part }) {
          if (part.type === "start") {
            return { mode, model };
          }

          if (part.type !== "finish") return undefined;

          return {
            mode,
            model,
            durationMs: Date.now() - startTime,
          };
        },
        async onFinish(event) {
          if (event.isAborted) return;

          if (hasPendingToolCalls(event.responseMessage)) return;

          // Streamed finish metadata is written before the provider reports
          // usage, so resolve usage here and store credits on the saved reply.
          let usage: LanguageModelUsage | null = null;
          try {
            usage = await result.totalUsage;
          } catch (error) {
            log("error", "chat_usage_unavailable", {
              requestId: c.get("requestId"),
              userId,
              sessionId: id,
              model,
              error: serializeError(error),
            });
            captureException(error, {
              requestId: c.get("requestId"),
              userId,
              tags: { area: "chat_usage", model },
              extra: { sessionId: id },
            });
          }

          let credits: number | null = null;
          if (usage) {
            try {
              credits = calculateCreditsForUsage({
                provider: resolvedModel.provider,
                model: resolvedModel.modelId,
                usage,
              }).credits;
            } catch (error) {
              log("error", "credits_calculation_failed", {
                requestId: c.get("requestId"),
                userId,
                sessionId: id,
                model,
                error: serializeError(error),
              });
              captureException(error, {
                requestId: c.get("requestId"),
                userId,
                tags: { area: "credits_calculation", model },
                extra: { sessionId: id },
              });
            }
          }

          const savedMessages =
            usage || credits != null
              ? event.messages.map((message) =>
                  message.id === event.responseMessage.id
                    ? {
                        ...message,
                        metadata: {
                          ...message.metadata,
                          durationMs: Date.now() - startTime,
                          ...(usage ? { usage } : {}),
                          ...(credits != null ? { credits } : {}),
                        },
                      }
                    : message,
                )
              : event.messages;

          await db.session.update({
            where: { id, userId },
            data: {
              messages: savedMessages as unknown as Prisma.InputJsonValue,
            },
          });

          if (credits == null || credits <= 0) return;

          try {
            await ingestAiUsage({
              externalCustomerId: userId,
              eventId: `chat-message:${event.responseMessage.id}`,
              credits,
            });
          } catch (error) {
            log("error", "polar_usage_ingest_failed", {
              sessionId: id,
              messageId: event.responseMessage.id,
              userId,
              error: serializeError(error),
            });
            captureException(error, {
              requestId: c.get("requestId"),
              userId,
              tags: { area: "polar_usage_ingest", model },
              extra: { sessionId: id, messageId: event.responseMessage.id },
            });
          }
        },
        onError(error) {
          // Log details for us, return a generic message: raw provider errors
          // can contain env var names or upstream messages.
          log("error", "chat_stream_failed", {
            requestId: c.get("requestId"),
            userId,
            sessionId: id,
            model,
            error: serializeError(error),
          });
          captureException(error, {
            requestId: c.get("requestId"),
            userId,
            tags: { area: "chat_stream", model },
            extra: { sessionId: id },
          });
          return "The AI provider failed to respond. Please try again.";
        },
      });
    },
  );

export default app;