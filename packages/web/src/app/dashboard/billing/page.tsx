import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { CreditCard } from "lucide-react";
import { SectionPlaceholder } from "@/components/dashboard/section-placeholder";

export const metadata: Metadata = {
  title: "Credits & billing",
  description: "Your NightCLI credit balance, purchases and billing portal.",
};

export default async function BillingPage() {
  await auth.protect();

  return (
    <SectionPlaceholder
      icon={CreditCard}
      title="Credits & billing"
      description="Your balance, purchases and billing portal in one place."
      note="A full billing view is on its way. For now, use Buy credits or the billing portal on the Overview page — payments run in Polar sandbox."
    />
  );
}
