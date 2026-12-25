import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  DEMO_OVERVIEW,
  Overview,
} from "@/components/dashboard/overview";
import { DashboardShell } from "@/components/dashboard/shell";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

/**
 * Development-only dashboard preview with demo data — used to capture the
 * landing page screenshots and walkthrough video without signing in.
 * Returns 404 in production builds.
 */
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <DashboardShell preview>
      <Overview demo={DEMO_OVERVIEW} />
    </DashboardShell>
  );
}
