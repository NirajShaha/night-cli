import Link from "next/link";
import { Brand } from "@/components/brand";

export function AuthShell({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="dark relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-12 text-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-grid mask-radial-fade absolute inset-0 opacity-70" />
        <div className="absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
      </div>

      <div className="relative flex w-full max-w-md flex-col items-center gap-6">
        <Brand />
        {children}
        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          {footer ?? (
            <>
              Free sandbox credits · no real charges ·{" "}
              <Link
                href="/"
                className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                Back to home
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
