import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BillingView } from "@/components/dashboard/billing-view";
import { Overview } from "@/components/dashboard/overview";
import { SessionDetail } from "@/components/dashboard/session-detail";
import { SessionsView } from "@/components/dashboard/sessions-view";
import { DashboardShell } from "@/components/dashboard/shell";
import {
  DEMO_BALANCE,
  DEMO_OVERVIEW,
  DEMO_SESSION_DETAIL,
  DEMO_SESSIONS,
} from "@/lib/demo";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

type PreviewProps = {
  searchParams: Promise<{ view?: string | string[] }>;
};

/**
 * Development-only dashboard preview with demo data — used to check the
 * dashboard screens and capture screenshots/video without signing in.
 * Views: overview (default), sessions, session, billing. 404 in production.
 */
export default async function PreviewPage({ searchParams }: PreviewProps) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const params = await searchParams;
  const view = typeof params.view === "string" ? params.view : "overview";

  if (view === "sessions") {
    return (
      <DashboardShell preview activeHref="/dashboard/sessions">
        <SessionsView demo={DEMO_SESSIONS} />
      </DashboardShell>
    );
  }

  if (view === "session") {
    return (
      <DashboardShell preview activeHref="/dashboard/sessions">
        <SessionDetail id={DEMO_SESSION_DETAIL.id} demo={DEMO_SESSION_DETAIL} />
      </DashboardShell>
    );
  }

  if (view === "billing") {
    return (
      <DashboardShell preview activeHref="/dashboard/billing">
        <BillingView demo={DEMO_BALANCE} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell preview>
      <Overview demo={DEMO_OVERVIEW} />
    </DashboardShell>
  );
}
