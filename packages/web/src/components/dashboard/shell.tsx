"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  CreditCard,
  LayoutDashboard,
  Menu,
  MessagesSquare,
  Settings,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { GithubIcon } from "@/components/icons";
import { CopyCommand } from "@/components/copy-command";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/sessions", label: "Sessions", icon: MessagesSquare },
  { href: "/dashboard/billing", label: "Credits & billing", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const COMMAND = "bunx @nirajshaha/nightcli";

function isActive(pathname: string, item: (typeof NAV)[number]) {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({
  pathname,
  onNavigate,
  preview = false,
}: {
  pathname: string;
  onNavigate?: () => void;
  preview?: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border/70 px-5">
        <Brand href="/dashboard" />
        {preview ? (
          <span className="rounded-full border border-border/70 bg-background/40 px-2 py-0.5 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            preview
          </span>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.16em] text-muted-foreground/70 uppercase">
          Workspace
        </p>
        <nav className="space-y-1" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4",
                    active ? "text-violet-300" : "text-muted-foreground/80",
                  )}
                />
                {item.label}
                {active ? (
                  <span className="ml-auto size-1.5 rounded-full bg-violet-400" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8 rounded-xl border border-sidebar-border/80 bg-sidebar-accent/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Sparkles className="size-3.5 text-violet-400" />
            Use NightCLI in your terminal
          </div>
          <CopyCommand
            command={COMMAND}
            className="mt-3 w-full border-border/60 bg-background/60 px-2.5 py-2 text-[11px]"
          />
        </div>
      </div>

      <div className="border-t border-sidebar-border/70 px-5 py-3.5 text-[11px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>NightCLI v0.1.0</span>
          <div className="flex items-center gap-0.5">
            <a
              href="https://github.com/NirajShaha/night-cli"
              target="_blank"
              rel="noreferrer"
              aria-label="NightCLI on GitHub"
              className={buttonVariants({ variant: "ghost", size: "icon-xs" })}
            >
              <GithubIcon className="size-3.5" />
            </a>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({
  children,
  preview = false,
  activeHref,
}: {
  children: React.ReactNode;
  preview?: boolean;
  /** Highlights a nav item in preview mode (where the URL is /preview). */
  activeHref?: string;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navPath = activeHref ?? pathname;
  const current = NAV.find((item) => isActive(navPath, item));

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarContent pathname={navPath} preview={preview} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-72 border-sidebar-border bg-sidebar p-0 sm:max-w-xs"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          <SidebarContent
            pathname={navPath}
            preview={preview}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header className="glass sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border/60 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-muted-foreground sm:inline">
                Dashboard
              </span>
              <span className="hidden text-muted-foreground/40 sm:inline">
                /
              </span>
              <span className="font-medium tracking-tight">
                {current?.label ?? "Overview"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-card/50 px-2.5 py-1 text-[11px] text-muted-foreground md:inline-flex">
              <span className="size-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
              Polar sandbox
            </span>
            {preview ? (
              <span
                aria-hidden
                className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-sky-500 text-[11px] font-semibold text-white ring-2 ring-background"
              >
                NS
              </span>
            ) : (
              <UserButton
                appearance={{ elements: { avatarBox: "size-8" } }}
              />
            )}
          </div>
        </header>

        <main className="relative flex-1">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-violet-500/[0.06] to-transparent"
          />
          <div className="relative mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
