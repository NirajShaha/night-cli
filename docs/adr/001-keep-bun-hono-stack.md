# ADR-001 — Keep the existing Bun + Hono + OpenTUI stack and add a Next.js dashboard

- **Status:** Accepted
- **Date:** 24–25 Dec 2026 (recorded 25 Dec 2026)
- **Context:** NightCLI already existed as a Bun workspace: an OpenTUI/React terminal app, a Hono API, Prisma 7 + Postgres (Neon), Clerk login, Polar credits and the AI SDK 6. The portfolio goal here is to ship an existing service safely — tests, CI, Docker, deploy, observability, a real dashboard — not to rewrite it.
- **Options:**
  1. **Rewrite the API** in Node/Express or NestJS with a separate React SPA. More familiar to large companies, but adds weeks of rewrite work and shows no evidence of maintaining/shipping an existing codebase.
  2. **Keep the Bun monorepo and add `packages/web`**: Next.js 16.5 App Router, Tailwind v4, shadcn (Base UI), Clerk, SWR, on the typed Hono RPC client `hc<AppType>`.
  3. **Add a Next.js BFF** whose server routes proxy the API. Hides the API token from the browser, but adds a second deploy surface, duplicated auth logic and a spof.
- **Decision:** Option 2. Keep Bun, Hono, Prisma and the CLI unchanged in shape; add `packages/web` in the same workspace and call the API directly from the browser with the Clerk session token. Reuse the server's exported `AppType` so request/response types are checked end to end.
- **Consequences:**
  - **Positive:** one lockfile, one CI pipeline, shared types; the CLI and the dashboard share one API, one Clerk app and one credits ledger.
  - **Negative:** the web build type-checks workspace code outside its root directory, so Vercel must include files outside `packages/web` and install the Bun workspace (see ADR-002).
  - **Negative:** Bun is less common than Node in big companies; the runtime is Bun and the differences are worth naming in interviews.
  - **Negative:** the browser talks to the API cross-origin, so `CORS_ORIGIN` must list the web origin. CORS is not a security boundary; bearer-token auth, ownership checks and rate limits are.
- **Related:** `packages/web/README.md`, `docs/deploy.md`, `docs/adr/002-deploy-topology.md`.
