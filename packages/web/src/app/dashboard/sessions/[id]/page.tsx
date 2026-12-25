import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { SessionDetail } from "@/components/dashboard/session-detail";

export const metadata: Metadata = {
  title: "Session",
  description: "A NightCLI session transcript with model and credit details.",
};

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await auth.protect();
  const { id } = await params;

  return <SessionDetail id={id} />;
}
