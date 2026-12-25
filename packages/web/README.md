# NightCLI web

Landing page + dashboard for [NightCLI](https://github.com/NirajShaha/night-cli), built with Next.js 16.5 (App Router), Tailwind CSS v4, shadcn/ui (Base UI), Clerk and the typed Hono RPC client.

## Run locally

1. Start the API from the repo root (`bun run dev:server`, port 3000) with `CORS_ORIGIN=http://localhost:3001` in the root `.env`.
2. Create `packages/web/.env.local` from `.env.example`:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — same Clerk app as the CLI (public key).
   - `NEXT_PUBLIC_API_URL=http://localhost:3000`
   - `NEXT_PUBLIC_APP_URL=http://localhost:3001`
   - the `NEXT_PUBLIC_CLERK_*` redirect URLs.
3. Run:

```bash
bun run --cwd packages/web dev   # http://localhost:3001
```

## Routes

| Route | What |
|---|---|
| `/` | Public landing page: hero terminal, walkthrough video, features, quickstart |
| `/sign-in`, `/sign-up` | Clerk sign-in / sign-up (same account as the CLI) |
| `/dashboard` | Protected overview: credits, sessions, messages, activity, recent sessions |
| `/dashboard/sessions` | Session history (next iteration) |
| `/dashboard/billing`, `/dashboard/settings` | Billing (next iteration), Clerk profile |
| `/preview` | Dev-only dashboard preview with demo data (404 in production); used for screenshots and the walkthrough video |

## Media assets

- `public/walkthrough-poster.jpg` — landing page video thumbnail (1600×900)
- `public/walkthrough.mp4` — short silent walkthrough shown in the landing page video dialog

## Auth model

- `src/proxy.ts` runs `clerkMiddleware()` (Next.js 16 proxy convention).
- Each protected layout/page calls `await auth.protect()`.
- The browser gets a Clerk session token via `getToken()`; every API request sends it as `Authorization: Bearer <token>`. The API accepts both CLI OAuth tokens and web session tokens.

## Scripts

```bash
bun run --cwd packages/web dev     # dev server on :3001
bun run --cwd packages/web build   # production build
bun run --cwd packages/web lint
```
