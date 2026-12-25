import Link from "next/link";
import { Brand } from "@/components/brand";
import { GithubIcon } from "@/components/icons";

const FOOTER_LINKS = [
  {
    label: "GitHub",
    href: "https://github.com/NirajShaha/night-cli",
    external: true,
  },
  {
    label: "npm",
    href: "https://www.npmjs.com/package/@nirajshaha/nightcli",
    external: true,
  },
  {
    label: "API status",
    href: "https://nightcli-api-niraj.onrender.com/healthz",
    external: true,
  },
  { label: "Dashboard", href: "/dashboard", external: false },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <Brand />
          <p className="text-sm leading-relaxed text-muted-foreground">
            An AI coding agent for your terminal — streaming answers,
            repo-aware tools and prepaid credits, with a clean dashboard.
          </p>
          <p className="text-xs text-muted-foreground/80">
            © {new Date().getFullYear()} Niraj Shaha. MIT licensed.
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:gap-16">
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
              Links
            </p>
            <ul className="space-y-2 text-sm">
              {FOOTER_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    {...(link.external
                      ? { target: "_blank", rel: "noreferrer" }
                      : {})}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
              Built with
            </p>
            <p className="max-w-[15rem] text-sm leading-relaxed text-muted-foreground">
              Bun, Hono, Next.js, Clerk, Polar, Neon and the Vercel AI SDK.
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground/80">
              <GithubIcon className="size-3.5" />
              Payments run in Polar sandbox — no real charges.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
