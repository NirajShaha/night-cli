import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { Overview } from "@/components/dashboard/overview";

export const metadata: Metadata = {
  title: "Overview",
  description: "Your NightCLI credits, sessions and recent activity.",
};

export default async function DashboardPage() {
  await auth.protect();

  return <Overview />;
}
