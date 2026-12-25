import type { Metadata } from "next";
import { auth, currentUser } from "@clerk/nextjs/server";
import { UserProfile } from "@clerk/nextjs";
import {
  Fingerprint,
  Mail,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your NightCLI profile and security settings.",
};

function AccountRow({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p
          className={cn(
            "truncate text-[13px] font-medium",
            mono && "font-mono text-[12px] font-normal",
          )}
          title={value}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export default async function SettingsPage() {
  await auth.protect();
  const user = await currentUser();

  const name =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "NightCLI user";
  const email =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses?.[0]?.emailAddress ??
    "Not set";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, email addresses and security. This is the same
          account you use for the CLI.
        </p>
      </div>

      <Card className="border-border/60 bg-card/50 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Account</CardTitle>
          <CardDescription className="text-xs">
            Shared with the CLI through Clerk.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <AccountRow icon={UserRound} label="Name" value={name} />
            <AccountRow icon={Mail} label="Email" value={email} />
            <AccountRow
              icon={Fingerprint}
              label="User ID"
              value={user?.id ?? "—"}
              mono
            />
          </div>
          <p className="flex items-start gap-1.5 border-t border-border/60 pt-3 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            Use the profile panel below to change your name, email addresses,
            password or connected accounts.
          </p>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card/30 p-2 backdrop-blur sm:p-4">
        <UserProfile />
      </div>
    </div>
  );
}
