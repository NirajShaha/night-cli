import Link from "next/link";
import { LayoutDashboard } from "lucide-react";
import { Brand } from "@/components/brand";
import { GithubIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#demo", label: "Demo" },
  { href: "#quickstart", label: "Quickstart" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="glass sticky top-0 z-40 border-b border-border/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Brand />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-5">
          <div className="hidden items-center gap-1 sm:flex">
            <Link
              href="https://github.com/NirajShaha/night-cli"
              target="_blank"
              rel="noreferrer"
              aria-label="NightCLI on GitHub"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <GithubIcon className="size-4" />
            </Link>
            <ThemeToggle />
          </div>

          {signedIn ? (
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ size: "sm" }), "h-8 gap-1.5 px-3")}
            >
              <LayoutDashboard className="size-3.5" />
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "h-8 px-3",
                )}
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className={cn(buttonVariants({ size: "sm" }), "h-8 px-3")}
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
