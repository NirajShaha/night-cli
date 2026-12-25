"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import useSWR from "swr";
import {
  ChevronLeft,
  ChevronRight,
  SquareTerminal,
} from "lucide-react";
import { CopyCommand } from "@/components/copy-command";
import { ErrorState } from "@/components/dashboard/error-state";
import { SessionRow } from "@/components/dashboard/session-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { API_URL, readError, type SessionSummary } from "@/lib/api";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;
const COMMAND = "bunx @nirajshaha/nightcli";

function SessionsSkeleton() {
  return (
    <div className="space-y-1 p-2">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex items-start gap-3 px-3 py-3">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3 max-w-xs" />
            <Skeleton className="h-3 w-44" />
            <div className="flex gap-1.5">
              <Skeleton className="h-5 w-28 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SessionsView({ demo }: { demo?: SessionSummary[] }) {
  const { getToken } = useAuth();
  const [page, setPage] = useState(0);
  const offset = page * PAGE_SIZE;

  const query = useSWR(
    demo ? null : ["nightcli:sessions-page", page],
    async () => {
      const token = await getToken();
      const url = new URL(`${API_URL}/sessions`);
      url.searchParams.set("limit", String(PAGE_SIZE));
      url.searchParams.set("offset", String(offset));
      const res = await fetch(url, {
        headers: token ? { authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        throw new Error(await readError(res, "Could not load your sessions."));
      }
      return (await res.json()) as SessionSummary[];
    },
    { revalidateOnFocus: false, keepPreviousData: true },
  );

  const sessions = demo
    ? demo.slice(offset, offset + PAGE_SIZE)
    : (query.data ?? []);
  const loading = !demo && query.isLoading;
  const validating = !demo && query.isValidating;
  const error = query.error as Error | undefined;
  const hasMore = sessions.length === PAGE_SIZE;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">Sessions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every conversation you&apos;ve started from the CLI, newest first.
        </p>
      </div>

      <Card className="border-border/60 bg-card/50 backdrop-blur">
        <CardContent className="p-2">
          {loading && !error ? (
            <SessionsSkeleton />
          ) : error ? (
            <ErrorState
              title="Couldn't load sessions"
              message={error.message}
              onRetry={() => void query.mutate()}
            />
          ) : sessions.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-muted/40 text-muted-foreground">
                <SquareTerminal className="size-5" />
              </span>
              <p className="mt-4 text-sm font-medium">
                {page > 0 ? "No more sessions" : "No sessions yet"}
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                {page > 0
                  ? "You've reached the end of your session history."
                  : "Install the CLI and start your first chat. Every conversation shows up here with its model, messages and credits."}
              </p>
              {page > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-5 h-7 gap-1.5 px-3 text-xs"
                  onClick={() =>
                    setPage((current) => Math.max(0, current - 1))
                  }
                >
                  <ChevronLeft className="size-3.5" />
                  Previous page
                </Button>
              ) : (
                <CopyCommand
                  command={COMMAND}
                  className="mt-5 bg-background/60 px-3 py-2 text-[12px]"
                />
              )}
            </div>
          ) : (
            <ul
              className={cn(
                "space-y-0.5 transition-opacity",
                validating && "opacity-60",
              )}
            >
              {sessions.map((session) => (
                <li key={session.id}>
                  <SessionRow session={session} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
        <p className="text-center text-xs leading-relaxed text-muted-foreground sm:text-left">
          Page {page + 1}
          {validating ? " · updating…" : ""} · Credits are recorded per
          assistant reply; older sessions show 0.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-3 text-xs"
            disabled={page === 0 || validating}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
          >
            <ChevronLeft className="size-3.5" />
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 px-3 text-xs"
            disabled={!hasMore || loading || validating}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
