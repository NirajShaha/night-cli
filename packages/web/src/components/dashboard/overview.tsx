"use client";

import { useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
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
import { CopyCommand } from "@/components/copy-command";
import { SessionRow } from "@/components/dashboard/session-row";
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
import type { OverviewDemo } from "@/lib/demo";
import {
  creditsToUsd,
  formatCredits,
  shortModelName,
} from "@/lib/format";
import { usePolarRedirect } from "@/lib/use-polar";
import { cn } from "@/lib/utils";

const COMMAND = "bunx @nirajshaha/nightcli";
const DAY_MS = 86_400_000;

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
              accent &&
                "border-violet-400/25 bg-violet-500/15 text-violet-700 dark:text-violet-300",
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
        <div key={index} className="flex items-start gap-3 px-2 py-2.5">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3 max-w-xs" />
            <Skeleton className="h-3 w-40" />
            <div className="flex gap-1.5">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Overview({ demo }: { demo?: OverviewDemo }) {
  const api = useApiClient();
  const { busy, go } = usePolarRedirect(api);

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
            disabled={busy !== null}
            onClick={() => void go("portal")}
          >
            <ExternalLink className="size-3.5" />
            {busy === "portal" ? "Opening…" : "Billing portal"}
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 px-3"
            disabled={busy !== null}
            onClick={() => void go("checkout")}
          >
            <CreditCard className="size-3.5" />
            {busy === "checkout" ? "Opening checkout…" : "Buy credits"}
          </Button>
        </div>
      </div>

      {balanceError && !demo ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-200/90">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="size-3.5 shrink-0" />
            {balanceError.message}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="gap-1.5 text-amber-700 hover:bg-amber-500/10 dark:text-amber-100"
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
          hint="Latest 50 · view all in Sessions"
        />
        <StatCard
          label="Messages"
          icon={Activity}
          loading={loading && !sessionsError}
          value={sessionsError ? "—" : formatCredits(totalMessages)}
          hint="Across loaded sessions"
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
                <span className="flex size-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300">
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
                  <li key={session.id}>
                    <SessionRow session={session} />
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
                <Sparkles className="size-3.5 text-violet-600 dark:text-violet-400" />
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
