import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { BillingView } from "@/components/dashboard/billing-view";

export const metadata: Metadata = {
  title: "Credits & billing",
  description: "Your NightCLI credit balance, top-ups and billing portal.",
};

export default async function BillingPage() {
  await auth.protect();

  return <BillingView />;
}
