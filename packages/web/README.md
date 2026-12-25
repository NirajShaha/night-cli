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
| `/dashboard` | Protected overview: credits, sessions, messages, activity, recent sessions (each links to its transcript) |
| `/dashboard/sessions` | Paginated session list (`limit` 10, `offset` paging via `GET /sessions`): title, model, mode, time, messages, credits used |
| `/dashboard/sessions/[id]` | Session transcript from `GET /sessions/:id`: user/assistant bubbles, tool calls, model/mode, credits, duration, tokens |
| `/dashboard/billing` | Credits & billing: live balance (`GET /billing/balance`), Buy credits (Polar sandbox checkout), billing portal, how credits work |
| `/dashboard/settings` | Account summary (Clerk `currentUser()`) + Clerk `<UserProfile />` |
| `/preview` | Dev-only dashboard preview with demo data, 404 in production. `?view=overview` (default), `sessions`, `session`, `billing` — used to check screens and capture screenshots/video |

## Credits in the UI

- `POST /chat` records `usage` and `credits` on each saved assistant reply; `GET /sessions` returns `creditsUsed` per session (sum of recorded reply credits; older replies show 0).
- Credits are spent in Polar; the dashboard only reads balance and opens checkout/portal — it never grants credits itself.

## Media assets

- `public/walkthrough-poster.jpg` — landing page video thumbnail (1600×900), captured from the live production dashboard
- `public/walkthrough.mp4` — 33 s silent walkthrough recorded on the live production site (landing → Overview → Sessions → transcript → Credits & Billing), 1280×720 H.264, no sound

## Deploy (Vercel)

- Production: **https://nightcli-web.vercel.app** — project `nightcli-web`, Git integration on `main`, Root Directory `packages/web` (keep *Include source files outside the Root Directory* enabled).
- `vercel.json` pins the install to Bun 1.5.0 from the repo root (`bunx bun@1.5.0 install --frozen-lockfile`) because Vercel's build container ships an older Bun that rejects the lockfile; a dummy `DATABASE_URL` is only for the server workspace's `prisma generate` postinstall.
- Env vars (Production + Preview): `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (server-only), `NEXT_PUBLIC_API_URL=https://nightcli-api-niraj.onrender.com`, `NEXT_PUBLIC_APP_URL=https://nightcli-web.vercel.app`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`, `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard`, `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard`. `NEXT_PUBLIC_*` changes need a redeploy.
- Render must set `CORS_ORIGIN=https://nightcli-web.vercel.app` so the browser can call the API; `/billing/success` then links back to `/dashboard/billing`.
- Full runbook, troubleshooting and the verified production journey: [`../../docs/deploy.md`](../../docs/deploy.md); architecture decisions: [`../../docs/adr/`](../../docs/adr/).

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
