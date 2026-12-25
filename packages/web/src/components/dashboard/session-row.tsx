import Link from "next/link";
import { ChevronRight, Coins, SquareTerminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SessionSummary } from "@/lib/api";
import {
  capitalize,
  formatCredits,
  shortModelName,
  timeAgo,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/** One session row, linked to its transcript. Used on Overview and Sessions. */
export function SessionRow({ session }: { session: SessionSummary }) {
  const hasCredits = session.creditsUsed > 0;

  return (
    <Link
      href={`/dashboard/sessions/${session.id}`}
      className="group flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
        <SquareTerminal className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium tracking-tight">
          {session.title}
        </p>
        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
          {timeAgo(session.createdAt)} · {formatCredits(session.messageCount)}{" "}
          message{session.messageCount === 1 ? "" : "s"}
          {session.mode ? ` · ${capitalize(session.mode)}` : ""}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            title={session.model ?? undefined}
            className="max-w-[190px] truncate border-border/70 bg-background/40 font-mono text-[10.5px] font-normal text-muted-foreground"
          >
            {shortModelName(session.model)}
          </Badge>
          <Badge
            variant="outline"
            title="Credits recorded for assistant replies in this session"
            className={cn(
              "gap-1 border-border/70 bg-background/40 text-[10.5px] font-normal tabular-nums",
              hasCredits
                ? "text-violet-700 dark:text-violet-300"
                : "text-muted-foreground",
            )}
          >
            <Coins className="size-2.5" />
            {hasCredits
              ? `${formatCredits(session.creditsUsed)} credit${session.creditsUsed === 1 ? "" : "s"}`
              : "0 credits"}
          </Badge>
        </div>
      </div>

      <ChevronRight className="mt-2 size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
