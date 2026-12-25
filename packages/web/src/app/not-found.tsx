import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 text-center">
      <div aria-hidden className="bg-grid mask-radial-fade pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative flex flex-col items-center">
        <Brand />
        <p className="mt-10 font-mono text-xs tracking-[0.24em] text-violet-300/90 uppercase">
          404 — not found
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          This page took a wrong turn.
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist, or it moved
          somewhere better.
        </p>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" }) + " mt-8 h-8 gap-1.5 px-3"}
        >
          <ArrowLeft className="size-3.5" />
          Back home
        </Link>
      </div>
    </div>
  );
}
