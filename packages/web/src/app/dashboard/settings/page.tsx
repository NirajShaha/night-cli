import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { UserProfile } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your NightCLI profile and security settings.",
};

export default async function SettingsPage() {
  await auth.protect();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, email addresses and security. This is the same
          account you use for the CLI.
        </p>
      </div>

      <div className="flex justify-start">
        <UserProfile />
      </div>
    </div>
  );
}
