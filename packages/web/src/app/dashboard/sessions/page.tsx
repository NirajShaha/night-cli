import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { SessionsView } from "@/components/dashboard/sessions-view";

export const metadata: Metadata = {
  title: "Sessions",
  description: "Your NightCLI sessions: models, messages and credit cost.",
};

export default async function SessionsPage() {
  await auth.protect();

  return <SessionsView />;
}
