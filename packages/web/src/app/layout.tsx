import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "NightCLI — the AI coding agent for your terminal",
    template: "%s · NightCLI",
  },
  description:
    "NightCLI is an AI coding assistant that lives in your terminal. Streaming chat, repo-aware tools and prepaid credits — with a clean dashboard for sessions and billing.",
  applicationName: "NightCLI",
  keywords: [
    "AI coding agent",
    "terminal",
    "CLI",
    "Bun",
    "Hono",
    "Next.js",
    "Clerk",
    "Polar",
  ],
  openGraph: {
    title: "NightCLI — the AI coding agent for your terminal",
    description:
      "Streaming AI chat, repo-aware tools and prepaid credits, with a clean dashboard for sessions and billing.",
    url: appUrl,
    siteName: "NightCLI",
    type: "website",
    images: [
      {
        url: "/walkthrough-poster.jpg",
        width: 1600,
        height: 900,
        alt: "NightCLI dashboard walkthrough",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NightCLI — the AI coding agent for your terminal",
    description:
      "Streaming AI chat, repo-aware tools and prepaid credits, with a clean dashboard for sessions and billing.",
    images: ["/walkthrough-poster.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <ClerkProvider
          afterSignOutUrl="/"
          appearance={{
            theme: dark,
            variables: {
              colorPrimary: "#8b5cf6",
              // Solid surface for Clerk popovers/modals (was "transparent",
              // which let the page show through the UserButton menu).
              colorBackground: "#111116",
              colorForeground: "#fafafa",
              colorMutedForeground: "#a1a1aa",
              colorNeutral: "#fafafa",
              borderRadius: "0.75rem",
              fontFamily: "var(--font-geist-sans)",
            },
            elements: {
              cardBox: "w-full shadow-none",
              card: "border border-white/10 bg-[#121216] shadow-2xl shadow-black/40",
              headerTitle: "tracking-tight",
              socialButtonsBlockButton:
                "border-white/10 bg-white/[0.04] hover:bg-white/[0.08]",
              formButtonPrimary:
                "bg-white text-zinc-950 hover:bg-zinc-200 font-medium",
              footerActionLink: "text-violet-300 hover:text-violet-200",
              footer: "bg-transparent",
              // Avatar trigger + account popover (UserButton)
              avatarBox: "size-8",
              userButtonPopoverCard:
                "overflow-hidden rounded-2xl border border-white/10 bg-[#111116] shadow-2xl shadow-black/60",
              userButtonPopoverMain: "bg-transparent",
              userButtonPopoverActions:
                "gap-0.5 border-t border-white/[0.07] bg-transparent p-2",
              userButtonPopoverActionButton:
                "rounded-lg text-zinc-300 hover:bg-white/[0.06] hover:text-white",
              userButtonPopoverActionButtonIconBox: "text-zinc-400",
              userButtonPopoverFooter: "hidden!",
            },
          }}
        >
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
            {children}
            <Toaster richColors position="top-center" />
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
