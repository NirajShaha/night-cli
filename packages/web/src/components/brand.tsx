import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex size-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-violet-500 via-indigo-500 to-sky-500 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.9)] ring-1 ring-white/15",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[17px]"
      >
        <path d="m5 7 5 5-5 5" />
        <path d="M12.5 17H19" />
      </svg>
    </span>
  );
}

export function Brand({
  href = "/",
  className,
  markClassName,
  showSuffix = true,
}: {
  href?: string;
  className?: string;
  markClassName?: string;
  showSuffix?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      <BrandMark className={markClassName} />
      {showSuffix ? (
        <span className="text-[15px] font-semibold tracking-tight text-foreground">
          nightcli
        </span>
      ) : null}
    </Link>
  );
}
