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
