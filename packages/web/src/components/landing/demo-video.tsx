"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function DemoVideo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Play the NightCLI walkthrough video"
        className="group relative block w-full overflow-hidden rounded-2xl border border-white/10 bg-card text-left shadow-2xl shadow-black/40 outline-none transition hover:border-white/20 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/walkthrough-poster.jpg"
          alt="NightCLI product walkthrough preview"
          width={1600}
          height={900}
          className="aspect-video w-full object-cover transition duration-700 group-hover:scale-[1.02]"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/15" />
        <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-violet-400 opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-violet-400" />
          </span>
          Product walkthrough · 0:33
        </span>
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-white text-zinc-950 shadow-[0_8px_40px_-4px_rgba(255,255,255,0.45)] transition-transform duration-300 group-hover:scale-110 sm:size-20">
            <Play className="ml-0.5 size-6 fill-current sm:size-7" />
          </span>
        </span>
        <span className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-5 sm:p-6">
          <span>
            <span className="block text-base font-medium tracking-tight text-white sm:text-lg">
              From install to first chat
            </span>
            <span className="mt-0.5 block text-sm text-white/70">
              Sign in with Clerk, buy sandbox credits, and meet the dashboard.
            </span>
          </span>
          <span className="hidden rounded-full border border-white/15 bg-black/40 px-3 py-1 text-xs text-white/80 backdrop-blur sm:inline-flex">
            No sound needed
          </span>
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton
          className="max-w-5xl overflow-hidden border-white/10 bg-black p-0 sm:max-w-5xl"
        >
          <DialogTitle className="sr-only">NightCLI product walkthrough</DialogTitle>
          <DialogDescription className="sr-only">
            A short screen recording walking through the NightCLI landing page
            and dashboard.
          </DialogDescription>
          {open ? (
            <video
              src="/walkthrough.mp4"
              poster="/walkthrough-poster.jpg"
              controls
              autoPlay
              playsInline
              className="aspect-video w-full bg-black"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
