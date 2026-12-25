import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  CreditCard,
  History,
  KeyRound,
  ShieldCheck,
  SquareTerminal,
  type LucideIcon,
} from "lucide-react";
import { CopyCommand } from "@/components/copy-command";
import { DemoVideo } from "@/components/landing/demo-video";
import { HeroTerminal } from "@/components/landing/hero-terminal";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "NightCLI — the AI coding agent for your terminal" },
};

type Feature = { icon: LucideIcon; title: string; description: string };

const FEATURES: Feature[] = [
  {
    icon: SquareTerminal,
    title: "Agentic tools, natively",
    description:
      "Build mode reads, searches, edits and runs commands in your repo. Plan mode stays read-only until you're ready.",
  },
  {
    icon: CreditCard,
    title: "Credits that settle to the token",
    description:
      "Prepaid credits are priced per model and settled through Polar usage events after every reply.",
  },
  {
    icon: History,
    title: "Every session, remembered",
    description:
      "Conversations persist in Postgres with their model and mode, and reopen from the CLI or the dashboard.",
  },
  {
    icon: KeyRound,
    title: "Passwordless CLI login",
    description:
      "Clerk OAuth with PKCE hands your terminal a short-lived token — no API keys pasted into config files.",
  },
  {
    icon: ShieldCheck,
    title: "Guardrails by default",
    description:
      "Input caps, per-user rate limits and daily chat budgets keep the free public demo healthy for everyone.",
  },
  {
    icon: Boxes,
    title: "One small bundle",
    description:
      "A single Bun bundle in a non-root container, deployed on Render with Neon Postgres and a Next.js dashboard.",
  },
];

const STEPS = [
  {
    title: "Install with Bun",
    description: "One command — no global install required.",
  },
  {
    title: "Sign in with Clerk",
    description:
      "Browser OAuth with PKCE; your token stays in your home directory, owner-only.",
  },
  {
    title: "Start shipping",
    description:
      "Switch between Build and Plan modes, pick a Gemini or Groq model, and go.",
  },
];

function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  align?: "center" | "left";
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" ? "mx-auto text-center" : "text-left",
      )}
    >
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-400/90">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export default async function LandingPage() {
  const { userId } = await auth();
  const signedIn = Boolean(userId);

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <SiteHeader signedIn={signedIn} />

      <main>
        {/* ------------------------------- Hero ------------------------------- */}
        <section className="relative isolate">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div className="bg-grid mask-radial-fade absolute inset-0 opacity-80" />
            <div className="absolute -top-52 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[140px]" />
            <div className="absolute top-24 -left-40 h-[360px] w-[360px] rounded-full bg-sky-500/10 blur-[120px]" />
            <div className="absolute top-40 -right-32 h-[380px] w-[380px] rounded-full bg-indigo-500/10 blur-[120px]" />
          </div>

          <div className="mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6 sm:pt-24">
            <div className="animate-fade-up mx-auto flex max-w-3xl flex-col items-center text-center">
              <Link
                href="https://www.npmjs.com/package/@nirajshaha/nightcli"
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-card/60 py-1 pr-3 pl-1.5 text-xs text-muted-foreground backdrop-blur transition-colors hover:border-border hover:text-foreground"
              >
                <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300">
                  v0.1.0
                </span>
                Now live on npm
                <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>

              <h1 className="mt-7 text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
                The AI coding agent for your{" "}
                <span className="text-gradient">terminal.</span>
              </h1>

              <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                NightCLI streams answers, reads and edits your repo, and keeps
                your sessions in sync — powered by Gemini and Groq, with
                prepaid credits and a dashboard that shows every token.
              </p>

              <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-10 w-full gap-2 px-5 text-[13px] sm:w-auto",
                  )}
                >
                  Open dashboard
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="https://www.npmjs.com/package/@nirajshaha/nightcli"
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "h-10 w-full gap-1.5 px-5 text-[13px] sm:w-auto",
                  )}
                >
                  View on npm
                  <ArrowUpRight className="size-4" />
                </Link>
              </div>

              <CopyCommand
                command="bunx @nirajshaha/nightcli"
                className="mt-4"
              />

              <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                {[
                  "Free sandbox credits",
                  "Gemini + Groq models",
                  "No card required",
                ].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="size-3 text-emerald-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="animate-fade-up mt-16 sm:mt-20"
              style={{ animationDelay: "120ms" }}
            >
              <HeroTerminal />
            </div>
          </div>
        </section>

        {/* ------------------------------- Demo ------------------------------- */}
        <section id="demo" className="scroll-mt-24 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              eyebrow="Walkthrough"
              title={
                <>
                  See NightCLI <span className="text-gradient">in motion.</span>
                </>
              }
              description="A 30-second tour: install the CLI, sign in with Clerk, grab sandbox credits and watch the dashboard come alive."
            />
            <div className="mx-auto mt-12 max-w-4xl">
              <DemoVideo />
            </div>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              Real UI, recorded in a browser · 1280×720 · no sound
            </p>
          </div>
        </section>

        {/* ------------------------------ Features ----------------------------- */}
        <section
          id="features"
          className="scroll-mt-24 border-t border-border/50 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeading
              eyebrow="Built for flow"
              title={
                <>
                  Everything a terminal agent needs.
                  <br className="hidden sm:block" />{" "}
                  <span className="text-muted-foreground">
                    Nothing it doesn&apos;t.
                  </span>
                </>
              }
              description="Small, focused pieces that work together — a CLI, an API, a database and a dashboard."
            />

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="card-hover group relative overflow-hidden rounded-2xl border border-border/70 bg-card/50 p-6 backdrop-blur"
                  >
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full bg-violet-500/10 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                    />
                    <div className="mb-5 inline-flex size-10 items-center justify-center rounded-xl border border-border/70 bg-muted/60 text-foreground shadow-inner">
                      <Icon className="size-[18px]" />
                    </div>
                    <h3 className="text-[15px] font-medium tracking-tight">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ----------------------------- Quickstart ---------------------------- */}
        <section
          id="quickstart"
          className="scroll-mt-24 border-t border-border/50 py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <SectionHeading
                align="left"
                eyebrow="Quickstart"
                title="From zero to first chat in three steps."
                description="NightCLI runs on Bun. One command installs it, your browser handles sign-in, and credits are metered as you go."
              />

              <ol className="mt-8 space-y-5">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/50 font-mono text-[11px] font-medium text-violet-300">
                      0{index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium tracking-tight">
                        {step.title}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="relative">
              <div
                aria-hidden
                className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-violet-600/15 via-transparent to-sky-500/10 blur-2xl"
              />
              <div className="overflow-hidden rounded-2xl border border-border/70 bg-[#0b0b0f] shadow-2xl shadow-black/30">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
                  <span className="font-mono text-[11px] text-zinc-500">
                    terminal
                  </span>
                  <div className="flex items-center gap-1.5" aria-hidden>
                    <span className="size-2 rounded-full bg-white/10" />
                    <span className="size-2 rounded-full bg-white/10" />
                    <span className="size-2 rounded-full bg-white/10" />
                  </div>
                </div>
                <div className="space-y-3 overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-zinc-300 sm:p-6 sm:text-[13px]">
                  <p className="text-zinc-500"># 1 · install with Bun</p>
                  <p>
                    <span className="text-emerald-400">$</span>{" "}
                    <span className="text-zinc-100">
                      bunx @nirajshaha/nightcli
                    </span>
                  </p>
                  <p className="pt-2 text-zinc-500">
                    # 2 · sign in through your browser
                  </p>
                  <p>
                    <span className="text-zinc-500">›</span>{" "}
                    <span className="text-violet-300">/login</span>
                  </p>
                  <p className="pt-2 text-zinc-500">
                    # 3 · open a session in any repo
                  </p>
                  <p>
                    <span className="text-zinc-500">›</span>{" "}
                    <span className="text-violet-300">/new</span>{" "}
                    <span className="text-zinc-400">
                      &quot;Explain how auth works in this repo&quot;
                    </span>
                    <span className="animate-caret ml-1 inline-block h-3.5 w-[7px] translate-y-[2px] bg-violet-300/90" />
                  </p>
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Public demo: payments run in Polar sandbox with test card{" "}
                <span className="font-mono">4242 4242 4242 4242</span>.
              </p>
            </div>
          </div>
        </section>

        {/* -------------------------------- CTA ------------------------------- */}
        <section className="py-8 sm:py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/50 px-6 py-14 text-center backdrop-blur sm:px-12">
              <div
                aria-hidden
                className="bg-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl"
              />
              <div className="relative">
                <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                  Ready when you are.
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Open the dashboard to check your credits and sessions — or
                  jump straight into the terminal and start building.
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href={signedIn ? "/dashboard" : "/sign-up"}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "h-10 gap-2 px-5 text-[13px]",
                    )}
                  >
                    {signedIn ? "Open dashboard" : "Create free account"}
                    <ArrowRight className="size-4" />
                  </Link>
                  <Link
                    href="https://github.com/NirajShaha/night-cli"
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "h-10 gap-1.5 px-5 text-[13px]",
                    )}
                  >
                    Star on GitHub
                    <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
