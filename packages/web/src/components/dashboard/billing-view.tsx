"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  ArrowRight,
  Coins,
  CreditCard,
  ExternalLink,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { CopyCommand } from "@/components/copy-command";
import { ErrorState } from "@/components/dashboard/error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { readError, useApiClient } from "@/lib/api";
import { formatCredits } from "@/lib/format";
import { usePolarRedirect } from "@/lib/use-polar";

const COMMAND = "bunx @nirajshaha/nightcli";

const CREDIT_FACTS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: Coins,
    title: "Credits are a usage unit",
    text: "1 credit covers about $0.01 of model usage. They have no cash value in sandbox.",
  },
  {
    icon: Sparkles,
    title: "Billed per reply",
    text: "Each answer is charged from its token usage at the model's price — at least 1 credit.",
  },
  {
    icon: ReceiptText,
    title: "Portal for receipts",
    text: "The Polar portal shows payments, invoices and payment methods.",
  },
];

const BUY_STEPS = [
  {
    title: "Open checkout",
    text: "Click Buy credits here or run /upgrade in the CLI.",
  },
  {
    title: "Pay with the test card",
    text: "Sandbox pack: 1,000 test credits for a $20 test charge (no real money) — card 4242 4242 4242 4242, any future date, any CVC.",
  },
  {
    title: "Credits arrive automatically",
    text: "Polar adds the pack to your credits meter once the payment completes; refresh to see it.",
  },
];

export function BillingView({ demo }: { demo?: { credits: number } }) {
  const api = useApiClient();
  const { busy, go } = usePolarRedirect(api);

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

  const credits = demo ? demo.credits : balanceQuery.data?.credits;
  const loading = !demo && balanceQuery.isLoading;
  const error = balanceQuery.error as Error | undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">
          Credits &amp; billing
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your balance, top-ups and billing portal in one place.
        </p>
      </div>

      {error && !demo ? (
        <Card className="border-border/60 bg-card/50 backdrop-blur">
          <CardContent className="p-2">
            <ErrorState
              compact
              title="Couldn't load your balance"
              message={error.message}
              onRetry={() => void balanceQuery.mutate()}
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="relative overflow-hidden border-violet-500/25 bg-gradient-to-br from-violet-500/[0.1] via-card/60 to-card/40 backdrop-blur lg:col-span-3">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-violet-500/15 blur-3xl"
          />
          <CardContent className="relative p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wide text-muted-foreground">
                Available credits
              </p>
              <Badge
                variant="outline"
                className="gap-1.5 border-border/70 bg-background/40 text-[10.5px] font-normal text-muted-foreground"
              >
                <span className="size-1.5 rounded-full bg-violet-400" />
                Polar sandbox
              </Badge>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-x-3 gap-y-1">
              {loading && !error ? (
                <Skeleton className="h-11 w-36" />
              ) : (
                <p className="text-4xl font-semibold tracking-[-0.03em] tabular-nums sm:text-5xl">
                  {credits !== undefined ? formatCredits(credits) : "—"}
                </p>
              )}
              {credits !== undefined && !loading ? (
                <span className="pb-1.5 text-sm text-muted-foreground">
                  credits
                </span>
              ) : null}
            </div>

            <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
              Credits are spent automatically as you chat in the CLI. Each
              reply is billed from its token usage (about $0.01 per credit),
              minimum 1 credit — credits have no cash value in sandbox.
            </p>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                size="sm"
                className="h-9 gap-1.5 px-4"
                disabled={busy !== null}
                onClick={() => void go("checkout")}
              >
                <CreditCard className="size-3.5" />
                {busy === "checkout" ? "Opening checkout…" : "Buy credits"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 px-4"
                disabled={busy !== null}
                onClick={() => void go("portal")}
              >
                <ExternalLink className="size-3.5" />
                {busy === "portal"
                  ? "Opening portal…"
                  : "Open billing portal"}
              </Button>
            </div>

            <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              Sandbox checkout: use test card 4242 4242 4242 4242, any future
              expiry and any CVC. No real charge is made.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/50 backdrop-blur lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              How credits work
            </CardTitle>
            <CardDescription className="text-xs">
              Simple, metered by usage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {CREDIT_FACTS.map((fact) => {
              const Icon = fact.icon;
              return (
                <div key={fact.title} className="flex gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-violet-700 dark:text-violet-300">
                    <Icon className="size-3.5" />
                  </span>
                  <div>
                    <p className="text-xs font-medium">{fact.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                      {fact.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border/60 bg-card/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">
              Buying credits
            </CardTitle>
            <CardDescription className="text-xs">
              Checkout opens Polar in the same browser tab.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {BUY_STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/40 font-mono text-[10px] text-muted-foreground">
                    0{index + 1}
                  </span>
                  <div>
                    <p className="text-xs font-medium">{step.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/50 backdrop-blur">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              Run out mid-session?
              <Sparkles className="size-3.5 text-violet-600 dark:text-violet-400" />
            </CardTitle>
            <CardDescription className="text-xs">
              Top up from the terminal or come back here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CopyCommand
              command={COMMAND}
              className="w-full justify-between bg-background/60 px-3 py-2 text-[11.5px]"
            />
            <div className="grid gap-2 text-[11.5px] leading-relaxed text-muted-foreground">
              <p>
                <span className="font-mono text-foreground/80">/upgrade</span>{" "}
                — opens the same sandbox checkout from the CLI.
              </p>
              <p>
                <span className="font-mono text-foreground/80">/usage</span> —
                opens this Polar billing portal from the CLI.
              </p>
            </div>
            <Link
              href="/dashboard/sessions"
              className="inline-flex items-center gap-1 text-xs text-foreground/80 transition-colors hover:text-foreground"
            >
              Review your sessions
              <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Payments run in Polar sandbox — credits have no cash value. The free
        public demo uses free-tier Gemini and Groq keys only.
      </p>
    </div>
  );
}
