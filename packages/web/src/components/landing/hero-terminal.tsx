import { CheckCircle2, FilePenLine, FileSearch, Play, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A static, realistic rendering of the NightCLI terminal session — used as the
 * hero visual on the landing page (and in the walkthrough video poster).
 */
export function HeroTerminal({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto w-full max-w-3xl", className)}>
      <div
        aria-hidden
        className="animate-glow absolute -inset-x-10 -top-12 -bottom-10 -z-10 rounded-[3rem] bg-gradient-to-tr from-violet-600/25 via-indigo-500/15 to-sky-400/20 blur-3xl"
      />

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c0c10]/95 shadow-2xl shadow-black/50 ring-1 ring-white/[0.04] backdrop-blur">
        {/* window chrome */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
            <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
            <span className="size-2.5 rounded-full bg-[#28c840]/80" />
          </div>
          <div className="font-mono text-[11px] text-zinc-500">
            nightcli — ~/projects/acme
          </div>
          <div className="hidden font-mono text-[11px] text-zinc-600 sm:block">
            bun 1.5
          </div>
        </div>

        {/* terminal body */}
        <div className="space-y-4 px-4 py-5 font-mono text-[12.5px] leading-relaxed text-zinc-300 sm:px-6 sm:py-6 sm:text-[13px]">
          <div className="flex items-center gap-2">
            <span className="text-emerald-400">$</span>
            <span className="text-zinc-100">bunx @nirajshaha/nightcli</span>
          </div>

          <div className="grid gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 text-[12px] sm:grid-cols-2 sm:gap-x-6">
            <p className="truncate">
              <span className="text-zinc-500">› /models</span>{" "}
              <span className="text-violet-300">gemini-3.5-flash-lite</span>
            </p>
            <p className="truncate">
              <span className="text-zinc-500">› /upgrade</span>{" "}
              <span className="text-zinc-400">1,000 credits</span>
            </p>
            <p className="truncate">
              <span className="text-zinc-500">› /login</span>{" "}
              <span className="text-zinc-400">Clerk · PKCE</span>
            </p>
            <p className="truncate">
              <span className="text-zinc-500">› /new</span>{" "}
              <span className="text-zinc-400">new session</span>
            </p>
          </div>

          <div className="flex items-start gap-2">
            <span className="mt-[1px] shrink-0 text-violet-400">❯</span>
            <p className="text-zinc-100">
              Refactor the auth middleware to verify JWTs and add tests.
            </p>
          </div>

          <div className="space-y-2.5 border-l border-white/[0.08] pl-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <Sparkles className="size-3.5 text-violet-400" />
                Build
              </span>
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <span className="flex size-4 items-center justify-center rounded bg-white/[0.06]">
                  <FileSearch className="size-2.5 text-sky-300" />
                </span>
                Read{" "}
                <span className="text-zinc-500">
                  packages/server/src/lib/auth.ts
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <span className="flex size-4 items-center justify-center rounded bg-white/[0.06]">
                  <FilePenLine className="size-2.5 text-amber-300" />
                </span>
                Edit{" "}
                <span className="text-zinc-500">
                  packages/server/src/lib/auth.ts
                </span>
                <span className="text-emerald-400">+42</span>
                <span className="text-rose-400">−18</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <span className="flex size-4 items-center justify-center rounded bg-white/[0.06]">
                  <Play className="size-2.5 text-emerald-300" />
                </span>
                Run <span className="text-zinc-500">bun test</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="size-3" /> 85 passed
                </span>
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pl-4 text-zinc-300">
            <p>
              Done. The middleware now verifies the session token with{" "}
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-violet-200">
                clerkClient.authenticateRequest
              </span>
              , accepts both CLI OAuth tokens and dashboard session tokens, and
              rejects everything else with{" "}
              <span className="text-zinc-400">401</span>.
            </p>
            <p className="flex items-center gap-2 text-zinc-500">
              <span className="text-emerald-400">✓</span> 1 file changed · 2
              tests added · 3 credits used
              <span className="animate-caret ml-0.5 inline-block h-3.5 w-[7px] translate-y-[2px] bg-violet-300/90" />
            </p>
          </div>
        </div>

        {/* status bar */}
        <div className="flex items-center justify-between border-t border-white/[0.07] bg-white/[0.02] px-4 py-2.5 font-mono text-[11px] text-zinc-500 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" />
              Build
            </span>
            <span className="text-zinc-700">/</span>
            <span>gemini-3.5-flash-lite</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-zinc-400">997 credits</span>
            <span className="hidden rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-zinc-500 sm:inline">
              ⌘K
            </span>
          </div>
        </div>
      </div>

      {/* floating accents */}
      <div className="animate-float absolute -top-5 -right-4 hidden items-center gap-2 rounded-full border border-white/10 bg-[#111116]/90 px-3.5 py-2 text-xs text-zinc-300 shadow-xl shadow-black/40 backdrop-blur md:flex">
        <CheckCircle2 className="size-3.5 text-emerald-400" />
        Payment received
        <span className="text-zinc-500">· Polar</span>
      </div>
      <div
        className="animate-float absolute -bottom-5 -left-4 hidden items-center gap-2 rounded-full border border-white/10 bg-[#111116]/90 px-3.5 py-2 text-xs text-zinc-300 shadow-xl shadow-black/40 backdrop-blur md:flex"
        style={{ animationDelay: "1.4s" }}
      >
        <span className="size-1.5 rounded-full bg-violet-400" />
        Session saved
        <span className="text-zinc-500">· Neon Postgres</span>
      </div>
    </div>
  );
}
