"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Coins,
  CreditCard,
  ExternalLink,
  MessagesSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { CopyCommand } from "@/components/copy-command";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { readError, useApiClient, type SessionSummary } from "@/lib/api";
import {
  capitalize,
  creditsToUsd,
  formatCredits,
  shortModelName,
  timeAgo,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const COMMAND = "bunx @nirajshaha/nightcli";
const DAY_MS = 86_400_000;

export type OverviewDemo = {
  credits: number;
  sessions: SessionSummary[];
};

function demoIso(daysAgo: number, hoursAgo = 0) {
  return new Date(
    Date.now() - daysAgo * DAY_MS - hoursAgo * 3_600_000,
  ).toISOString();
}

export const DEMO_OVERVIEW: OverviewDemo = {
  credits: 982,
  sessions: [
    {
      id: "demo_1",
      title: "Refactor the auth middleware to verify JWTs",
      createdAt: demoIso(0, 1),
      updatedAt: demoIso(0, 1),
      model: "gemini-3.5-flash-lite",
      mode: "BUILD",
      messageCount: 6,
    },
    {
      id: "demo_2",
      title: "Explain the Prisma schema and migrations",
      createdAt: demoIso(0, 4),
      updatedAt: demoIso(0, 4),
      model: "gemini-3.6-flash",
      mode: "PLAN",
      messageCount: 4,
    },
    {
      id: "demo_3",
      title: "Add rate limiting to the API routes",
      createdAt: demoIso(1, 2),
      updatedAt: demoIso(1, 2),
      model: "openai/gpt-oss-120b",
      mode: "BUILD",
      messageCount: 12,
    },
    {
      id: "demo_4",
      title: "Why is my Docker build slow?",
      createdAt: demoIso(2, 5),
      updatedAt: demoIso(2, 5),
      model: "qwen/qwen3.8-27b",
      mode: "PLAN",
      messageCount: 3,
    },
    {
      id: "demo_5",
      title: "Write tests for the credits math",
      createdAt: demoIso(3, 1),
      updatedAt: demoIso(3, 1),
      model: "gemini-3.5-flash-lite",
      mode: "BUILD",
      messageCount: 8,
    },
  ],
};

function StatCard({
  label,
  icon: Icon,
  value,
  hint,
  loading,
  accent,
}: {
  label: string;
  icon: LucideIcon;
  value: React.ReactNode;
  hint?: React.ReactNode;
  loading?: boolean;
  accent?: boolean;
}) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden border-border/60 bg-card/50 backdrop-blur",
        accent &&
          "border-violet-500/25 bg-gradient-to-br from-violet-500/[0.09] via-card/60 to-card/40",
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium tracking-wide text-muted-foreground">
            {label}
          </p>
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-lg border border-border/70 bg-muted/50",
              accent && "border-violet-400/25 bg-violet-500/15 text-violet-300",
            )}
          >
            <Icon className="size-3.5" />
          </span>
        </div>
        <div className="mt-3">
          {loading ? (
            <Skeleton className="h-8 w-20" />
          ) : (
            <p className="text-2xl font-semibold tracking-[-0.02em] tabular-nums">
              {value}
            </p>
          )}
          {hint ? (
            loading ? (
              <Skeleton className="mt-2 h-3.5 w-28" />
            ) : (
              <p className="mt-1.5 truncate text-xs text-muted-foreground">
                {hint}
              </p>
            )
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function SessionsSkeleton() {
  return (
    <div className="space-y-1 px-1 py-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 px-2 py-2.5">
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3 max-w-xs" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="hidden h-5 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

export function Overview({ demo }: { demo?: OverviewDemo }) {
  const api = useApiClient();
  const [buying, setBuying] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);

  const sessionsQuery = useSWR(
    demo ? null : "nightcli:sessions",
    async () => {
      const res = await api.sessions.$get();
      if (!res.ok) {
        throw new Error(await readError(res, "Could not load your sessions."));
      }
      return (await res.json()) as SessionSummary[];
    },
    { revalidateOnFocus: false },
  );

  const balanceQuery = useSWR(
    demo ? null : "nightcli:balance",
    async () => {
      const res = await api.billing.balance.$get();
      if (!res.ok) {
        throw new Error(
          await readError(res, "Could not load your credit balance."),
        );
      }
      return (await res.json()) as { credits: number };
    },
    { revalidateOnFocus: false },
  );

  const loading = !demo && (sessionsQuery.isLoading || balanceQuery.isLoading);
  const sessions = useMemo(
    () => (demo ? demo.sessions : (sessionsQuery.data ?? [])),
    [demo, sessionsQuery.data],
  );
  const credits = demo ? demo.credits : balanceQuery.data?.credits;

  const sessionsError = sessionsQuery.error as Error | undefined;
  const balanceError = balanceQuery.error as Error | undefined;

  const totalMessages = sessions.reduce(
    (total, session) => total + session.messageCount,
    0,
  );
  const models = useMemo(
    () =>
      [...new Set(sessions.map((session) => session.model).filter(Boolean))] as
        | string[]
        | [],
    [sessions],
  );
  const latestModel = models[0] ?? null;

  const activity = useMemo(() => {
    const now = new Date();
    const days: Array<{ key: string; label: string; count: number }> = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const start = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - offset,
      );
      const end = start + DAY_MS;
      days.push({
        key: new Date(start).toISOString().slice(0, 10),
        label: new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          timeZone: "UTC",
        }).format(new Date(start)),
        count: sessions.filter((session) => {
          const time = new Date(session.createdAt).getTime();
          return time >= start && time < end;
        }).length,
      });
    }
    return days;
  }, [sessions]);

  const maxActivity = Math.max(1, ...activity.map((day) => day.count));
  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 5),
    [sessions],
  );

  async function redirectToPolar(kind: "checkout" | "portal") {
    const setBusy = kind === "checkout" ? setBuying : setOpeningPortal;
    setBusy(true);
    try {
      const res =
        kind === "checkout"
          ? await api.billing.checkout.$post()
          : await api.billing.portal.$post();
      if (!res.ok) {
        throw new Error(
          await readError(
            res,
            kind === "checkout"
              ? "Could not start checkout."
              : "Could not open the billing portal.",
          ),
        );
      }
      const { url } = (await res.json()) as { url: string };
      window.location.href = url;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em]">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Credits, sessions and recent activity across your NightCLI
            workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 px-3"
            disabled={openingPortal}
            onClick={() => void redirectToPolar("portal")}
          >
            <ExternalLink className="size-3.5" />
            {openingPortal ? "Opening…" : "Billing portal"}
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 px-3"
            disabled={buying}
            onClick={() => void redirectToPolar("checkout")}
          >
            <CreditCard className="size-3.5" />
            {buying ? "Opening checkout…" : "Buy credits"}
          </Button>
        </div>
      </div>

      {balanceError && !demo ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-200/90">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="size-3.5 shrink-0" />
            {balanceError.message}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="gap-1.5 text-amber-100 hover:bg-amber-500/10"
            onClick={() => void balanceQuery.mutate()}
          >
            <RefreshCw className="size-3" />
            Retry
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Credits remaining"
          icon={Coins}
          accent
          loading={loading && !balanceError}
          value={credits !== undefined ? formatCredits(credits) : "—"}
          hint={
            credits !== undefined ? (
              <>
                {creditsToUsd(credits)} ·{" "}
                <span className="text-muted-foreground/80">sandbox</span>
              </>
            ) : balanceError ? (
              "Balance unavailable"
            ) : undefined
          }
        />
        <StatCard
          label="Sessions"
          icon={MessagesSquare}
          loading={loading && !sessionsError}
          value={sessionsError ? "—" : formatCredits(sessions.length)}
          hint="All time"
        />
        <StatCard
          label="Messages"
          icon={Activity}
          loading={loading && !sessionsError}
          value={sessionsError ? "—" : formatCredits(totalMessages)}
          hint="Across every session"
        />
        <StatCard
          label="Models used"
          icon={Sparkles}
          loading={loading && !sessionsError}
          value={sessionsError ? "—" : formatCredits(models.length)}
          hint={
            latestModel ? (
              <span className="font-mono text-[11px]">
                latest: {shortModelName(latestModel)}
              </span>
            ) : (
              "No models yet"
            )
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-border/60 bg-card/50 backdrop-blur lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-sm font-medium">
                Recent sessions
              </CardTitle>
              <CardDescription className="text-xs">
                Your latest CLI conversations.
              </CardDescription>
            </div>
            <Link
              href="/dashboard/sessions"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-7 gap-1 px-2 text-xs text-muted-foreground",
              )}
            >
              View all
              <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-2">
            {loading && !sessionsError ? (
              <SessionsSkeleton />
            ) : sessionsError ? (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-300">
                  <AlertTriangle className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Couldn&apos;t load sessions
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sessionsError.message}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1.5 px-3 text-xs"
                  onClick={() => void sessionsQuery.mutate()}
                >
                  <RefreshCw className="size-3" />
                  Try again
                </Button>
              </div>
            ) : recentSessions.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-12 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
                  <SquareTerminal className="size-5" />
                </span>
                <p className="mt-4 text-sm font-medium">No sessions yet</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Install the CLI and start your first chat. It will show up
                  here with its model, mode and message count.
                </p>
                <CopyCommand
                  command={COMMAND}
                  className="mt-5 bg-background/60 px-3 py-2 text-[12px]"
                />
              </div>
            ) : (
              <ul className="space-y-0.5">
                {recentSessions.map((session) => (
                  <li
                    key={session.id}
                    className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                      <SquareTerminal className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium tracking-tight">
                        {session.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                        {timeAgo(session.createdAt)} · {session.messageCount}{" "}
                        message{session.messageCount === 1 ? "" : "s"}
                        {session.mode ? ` · ${capitalize(session.mode)}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      title={session.model ?? undefined}
                      className="hidden max-w-[160px] truncate border-border/70 bg-background/40 font-mono text-[10.5px] font-normal text-muted-foreground sm:inline-flex"
                    >
                      {shortModelName(session.model)}
                    </Badge>
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="border-border/60 bg-card/50 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Activity</CardTitle>
              <CardDescription className="text-xs">
                Sessions started · last 7 days
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex h-28 items-end gap-1.5">
                {activity.map((day) => (
                  <div
                    key={day.key}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div className="flex h-20 w-full items-end justify-center">
                      {day.count > 0 ? (
                        <div
                          title={`${day.count} session${day.count === 1 ? "" : "s"}`}
                          className="w-full max-w-7 rounded-md bg-gradient-to-t from-violet-500/70 to-indigo-400 transition-all"
                          style={{
                            height: `${Math.max(14, (day.count / maxActivity) * 100)}%`,
                          }}
                        />
                      ) : (
                        <div className="h-1 w-full max-w-7 rounded-full bg-muted" />
                      )}
                    </div>
                    <span className="text-[10px] tracking-wide text-muted-foreground/70 uppercase">
                      {day.label.slice(0, 1)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/50 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                Use the CLI
                <Sparkles className="size-3.5 text-violet-400" />
              </CardTitle>
              <CardDescription className="text-xs">
                Start a session from any project folder.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <CopyCommand
                command={COMMAND}
                className="w-full justify-between bg-background/60 px-3 py-2 text-[11.5px]"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Gemini + Groq models</span>
                <Link
                  href="https://www.npmjs.com/package/@nirajshaha/nightcli"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-foreground/80 transition-colors hover:text-foreground"
                >
                  npm
                  <ExternalLink className="size-3" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5" />
        Payments run in Polar sandbox — credits have no cash value.
      </p>
    </div>
  );
}
