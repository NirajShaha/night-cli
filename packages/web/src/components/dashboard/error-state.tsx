import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  compact = false,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 px-4 text-center",
        compact ? "py-9" : "py-14",
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300">
        <AlertTriangle className="size-4" />
      </span>
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
          {message}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 gap-1.5 px-3 text-xs"
        onClick={onRetry}
      >
        <RefreshCw className="size-3" />
        {retryLabel}
      </Button>
    </div>
  );
}
