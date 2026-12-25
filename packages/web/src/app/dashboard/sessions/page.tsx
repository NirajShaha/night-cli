import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { MessagesSquare } from "lucide-react";
import { SectionPlaceholder } from "@/components/dashboard/section-placeholder";

export const metadata: Metadata = {
  title: "Sessions",
  description: "Your NightCLI sessions and transcripts.",
};

export default async function SessionsPage() {
  await auth.protect();

  return (
    <SectionPlaceholder
      icon={MessagesSquare}
      title="Sessions"
      description="Every conversation you've started from the CLI."
      note="Full session history and transcripts are landing in the next iteration. Your recent sessions are already live on the Overview page."
    />
  );
}
