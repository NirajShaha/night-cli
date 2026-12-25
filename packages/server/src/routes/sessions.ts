import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { db } from "@nightcli/database/client";

import type { AuthenticatedEnv } from "../middleware/require-auth";
import { requireCreditsBalance } from "../middleware/require-credits-balance";
import { sessionsCreateRateLimit } from "../middleware/rate-limit";

const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const createSessionValidator = zValidator(
  "json",
  createSessionSchema,
  (result, c) => {
    if (!result.success) {
      return c.json({ error: "Invalid request body" }, 400);
    }
  },
);

const listSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

type SessionMessage = {
  metadata?: { model?: unknown; mode?: unknown; credits?: unknown };
};

/** Small summary fields derived from the stored AI SDK UIMessages. */
function summarizeMessages(messages: unknown) {
  if (!Array.isArray(messages)) {
    return { messageCount: 0, model: null, mode: null, creditsUsed: 0 };
  }

  let model: string | null = null;
  let mode: string | null = null;
  let creditsUsed = 0;

  for (const message of messages as SessionMessage[]) {
    if (typeof message?.metadata?.model === "string") {
      model = message.metadata.model;
    }
    if (typeof message?.metadata?.mode === "string") {
      mode = message.metadata.mode;
    }
    const credits = message?.metadata?.credits;
    if (typeof credits === "number" && Number.isFinite(credits) && credits > 0) {
      creditsUsed += credits;
    }
  }

  return { messageCount: messages.length, model, mode, creditsUsed };
}

const app = new Hono<AuthenticatedEnv>()
  .get("/", async (c) => {
    const userId = c.get("userId");

    // Parsed manually (not as route middleware) so the RPC client type for
    // GET /sessions stays argument-free, which the CLI relies on.
    const parsedQuery = listSessionsQuerySchema.safeParse({
      limit: c.req.query("limit"),
      offset: c.req.query("offset"),
    });
    if (!parsedQuery.success) {
      return c.json({ error: "Invalid query parameters" }, 400);
    }
    const { limit, offset } = parsedQuery.data;

    const sessions = await db.session.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: offset,
      take: limit,
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        messages: true,
      },
    });

    return c.json(
      sessions.map(({ messages, ...session }) => ({
        ...session,
        ...summarizeMessages(messages),
      })),
    );
  })
  .get("/:id", async (c) => {
    const id = c.req.param("id");
    const userId = c.get("userId");

    const session = await db.session.findUnique({
      where: { id, userId },
    });

    if (!session) {
      return c.json({ error: "Session not found" }, 404);
    }

    return c.json(session);
  })
  .post("/", sessionsCreateRateLimit, requireCreditsBalance, createSessionValidator, async (c) => {
    const userId = c.get("userId");
    const data = c.req.valid("json");

    const session = await db.session.create({
      data: {
        ...data,
        userId,
      },
    });

    return c.json(session, 201);
  });

export default app;
