import { clerkMiddleware } from "@clerk/nextjs/server";

// Attaches Clerk auth state to every request (Next.js 16 proxy convention).
// Actual protection lives in each protected layout/page via `auth.protect()`.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
