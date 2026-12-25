"use client";

import { useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Coins,
  Loader2,
  MessagesSquare,
  Sparkles,
  SquareTerminal,
  UserRound,
  Wrench,
  XCircle,
} from "lucide-react";
import { ErrorState } from "@/components/dashboard/error-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  asStoredMessages,
  readError,
  sumCreditsUsed,
  useApiClient,
  type MessagePart,
  type SessionDetail as SessionDetailData,
  type StoredMessage,
} from "@/lib/api";
import {
  capitalize,
  formatCredits,
  formatDateTime,
  formatDuration,
  formatTokens,
  shortModelName,
} from "@/lib/format";
import { cn } from "@/lib/utils";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong
          key={`${keyPrefix}-b${index++}`}
          className="font-semibold text-foreground"
        >
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`${keyPrefix}-c${index++}`}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground/90"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/** Minimal Markdown for transcripts: bold, inline code, bullets, headings. */
function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-foreground/90">
      {text.split("\n").map((line, lineIndex) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <p key={lineIndex} className="flex gap-2 pl-1">
              <span className="select-none text-muted-foreground">•</span>
              <span className="min-w-0 break-words">
                {renderInline(
                  trimmed.replace(/^[-*]\s+/, ""),
                  `l${lineIndex}`,
                )}
              </span>
            </p>
          );
        }
        if (/^#{1,4}\s+/.test(trimmed)) {
          return (
            <p key={lineIndex} className="font-semibold text-foreground">
              {renderInline(
                trimmed.replace(/^#{1,4}\s+/, ""),
                `l${lineIndex}`,
              )}
            </p>
          );
        }
        return (
          <p key={lineIndex} className="break-words">
            {renderInline(line, `l${lineIndex}`)}
          </p>
        );
      })}
    </div>
  );
}

function toolNameFor(part: MessagePart) {
  if (part.type === "dynamic-tool") return part.toolName ?? "tool";
  if (typeof part.type === "string" && part.type.startsWith("tool-")) {
    return part.type.slice("tool-".length) || "tool";
  }
  return null;
}

function toolDetail(part: MessagePart) {
  const input = part.input;
  if (!input || typeof input !== "object") return "";
  const record = input as Record<string, unknown>;
  for (const key of ["command", "path", "pattern", "description"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      const firstLine = value.trim().split("\n")[0] ?? value.trim();
      return firstLine.slice(0, 90);
    }
  }
  return "";
}

function toolState(part: MessagePart): "done" | "failed" | "pending" {
  if (part.state === "output-available") return "done";
  if (part.state === "output-error") return "failed";
  return "pending";
}

function ToolPart({ part }: { part: MessagePart }) {
  const name = toolNameFor(part) ?? "tool";
  const detail = toolDetail(part);
  const state = toolState(part);

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
      <Wrench className="size-3 shrink-0 text-sky-600 dark:text-sky-300" />
      <span className="shrink-0 text-foreground/80">{name}</span>
      {detail ? (
        <span className="truncate text-muted-foreground/80" title={detail}>
          {detail}
        </span>
      ) : null}
      <span className="ml-auto inline-flex shrink-0 items-center gap-1">
        {state === "done" ? (
          <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
        ) : state === "failed" ? (
          <XCircle className="size-3 text-rose-600 dark:text-rose-400" />
        ) : (
          <Loader2 className="size-3 animate-spin" />
        )}
        <span className="hidden sm:inline">{state}</span>
      </span>
    </div>
  );
}

function MessageBubble({ message }: { message: StoredMessage }) {
  const isUser = message.role === "user";
  const parts = Array.isArray(message.parts) ? message.parts : [];
  const content = parts.filter((part) => {
    if (
      (part.type === "text" || part.type === "reasoning") &&
      typeof part.text === "string" &&
      part.text.trim()
    ) {
      return true;
    }
    return Boolean(toolNameFor(part));
  });

  const meta = message.metadata;
  const credits = meta?.credits;
  const usage = meta?.usage;
  const tokens =
    usage?.totalTokens ??
    (usage?.inputTokens != null && usage?.outputTokens != null
      ? usage.inputTokens + usage.outputTokens
      : undefined);

  return (
    <div className={cn("flex gap-2.5 sm:gap-3", isUser && "flex-row-reverse")}>
      <span
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border",
          isUser
            ? "border-border/70 bg-muted/50 text-muted-foreground"
            : "border-violet-500/25 bg-violet-500/15 text-violet-700 dark:text-violet-300",
        )}
      >
        {isUser ? (
          <UserRound className="size-3.5" />
        ) : (
          <Sparkles className="size-3.5" />
        )}
      </span>

      <div
        className={cn(
          "min-w-0 flex-1 space-y-2.5 rounded-2xl border px-3.5 py-3 sm:px-4",
          isUser
            ? "border-violet-500/20 bg-violet-500/[0.06] dark:bg-violet-500/[0.09]"
            : "border-border/60 bg-card/60",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <span className="font-medium text-foreground/90">
            {isUser ? "You" : "NightCLI"}
          </span>
          {!isUser && meta?.model ? (
            <Badge
              variant="outline"
              className="border-border/70 bg-background/40 font-mono text-[10px] font-normal text-muted-foreground"
            >
              {shortModelName(meta.model)}
            </Badge>
          ) : null}
          {!isUser && meta?.mode ? (
            <Badge
              variant="outline"
              className="border-border/70 bg-background/40 text-[10px] font-normal text-muted-foreground"
            >
              {capitalize(meta.mode)}
            </Badge>
          ) : null}
          {!isUser && credits != null ? (
            <span className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-300">
              <Coins className="size-3" />
              {formatCredits(credits)} credit{credits === 1 ? "" : "s"}
            </span>
          ) : null}
          {!isUser && meta?.durationMs != null ? (
            <span>{formatDuration(meta.durationMs)}</span>
          ) : null}
          {!isUser && tokens != null ? (
            <span>{formatTokens(tokens)} tokens</span>
          ) : null}
        </div>

        {content.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">
            No text content in this message.
          </p>
        ) : (
          <div className="space-y-2.5">
            {content.map((part, index) => {
              if (toolNameFor(part)) {
                return <ToolPart key={index} part={part} />;
              }
              if (part.type === "reasoning") {
                return (
                  <details
                    key={index}
                    className="rounded-lg border border-border/50 bg-background/30 px-2.5 py-1.5 text-[11.5px] text-muted-foreground"
                  >
                    <summary className="cursor-pointer select-none">
                      Reasoning
                    </summary>
                    <p className="mt-1.5 leading-relaxed break-words whitespace-pre-wrap">
                      {part.text}
                    </p>
                  </details>
                );
              }
              return (
                <RichText key={index} text={part.text ?? ""} />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-7 w-2/3 max-w-md" />
        <div className="flex flex-wrap gap-4">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      </div>
      <div className="space-y-5 rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={cn(
              "flex gap-3",
              index % 2 === 1 && "flex-row-reverse",
            )}
          >
            <Skeleton className="size-7 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2.5 rounded-2xl border border-border/60 p-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/dashboard/sessions"
      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" />
      All sessions
    </Link>
  );
}

export function SessionDetail({
  id,
  demo,
}: {
  id: string;
  demo?: SessionDetailData;
}) {
  const api = useApiClient();

  const query = useSWR(
    demo ? null : ["nightcli:session", id],
    async () => {
      const res = await api.sessions[":id"].$get({ param: { id } });
      if (res.status === 404) {
        throw new ApiError("Session not found", 404);
      }
      if (!res.ok) {
        throw new Error(await readError(res, "Could not load this session."));
      }
      return (await res.json()) as unknown as SessionDetailData;
    },
    { revalidateOnFocus: false },
  );

  const session = demo ?? query.data;
  const error = query.error as Error | undefined;
  const loading = !demo && query.isLoading;
  const messages = useMemo(
    () => asStoredMessages(session?.messages),
    [session],
  );
  const creditsUsed = useMemo(() => sumCreditsUsed(messages), [messages]);
  const totalDuration = useMemo(
    () =>
      messages.reduce(
        (total, message) =>
          total +
          (typeof message.metadata?.durationMs === "number"
            ? message.metadata.durationMs
            : 0),
        0,
      ),
    [messages],
  );
  const replyCount = messages.filter(
    (message) => message.role === "assistant",
  ).length;

  if (loading) {
    return <DetailSkeleton />;
  }

  if (error && !session) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <div className="space-y-6">
          <BackLink />
          <Card className="border-border/60 bg-card/50 backdrop-blur">
            <CardContent className="flex flex-col items-center px-4 py-16 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
                <SquareTerminal className="size-5" />
              </span>
              <p className="mt-4 text-sm font-medium">Session not found</p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                This session doesn&apos;t exist, or it belongs to another
                account.
              </p>
              <Link
                href="/dashboard/sessions"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "mt-5 h-8 gap-1.5 px-3 text-xs",
                )}
              >
                <ArrowLeft className="size-3.5" />
                Back to sessions
              </Link>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <BackLink />
        <Card className="border-border/60 bg-card/50 backdrop-blur">
          <CardContent className="p-2">
            <ErrorState
              title="Couldn't load this session"
              message={error.message}
              onRetry={() => void query.mutate()}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink />
        <div>
          <h1 className="text-balance text-2xl font-semibold tracking-[-0.025em]">
            {session.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              {formatDateTime(session.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessagesSquare className="size-3.5" />
              {formatCredits(messages.length)} message
              {messages.length === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Coins className="size-3.5" />
              {formatCredits(creditsUsed)} credit
              {creditsUsed === 1 ? "" : "s"} used
            </span>
            {totalDuration > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5" />
                {formatDuration(totalDuration)} total reply time
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {messages.length === 0 ? (
        <Card className="border-border/60 bg-card/50 backdrop-blur">
          <CardContent className="flex flex-col items-center px-4 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
              <MessagesSquare className="size-5" />
            </span>
            <p className="mt-4 text-sm font-medium">No messages yet</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
              This session exists, but no messages have been stored for it.
              Continue it from the CLI with{" "}
              <span className="font-mono text-foreground/80">/sessions</span>.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/60 bg-card/40 backdrop-blur">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-sm font-medium">Transcript</CardTitle>
              <CardDescription className="text-xs">
                {messages.length} messages · {replyCount} repl
                {replyCount === 1 ? "y" : "ies"} from NightCLI
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 pt-1 sm:pt-2">
            {messages.map((message, index) => (
              <MessageBubble
                key={message.id ? `${message.id}-${index}` : `message-${index}`}
                message={message}
              />
            ))}
          </CardContent>
        </Card>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        Credits are recorded when each reply finishes. Replies saved before 25
        Dec 2026 may show no credit cost.
      </p>
    </div>
  );
}
