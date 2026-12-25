# NightCLI

[![CI](https://github.com/NirajShaha/night-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/NirajShaha/night-cli/actions/workflows/ci.yml)
[![Deploy](https://github.com/NirajShaha/night-cli/actions/workflows/deploy.yml/badge.svg)](https://github.com/NirajShaha/night-cli/actions/workflows/deploy.yml)
[![npm](https://img.shields.io/npm/v/@nirajshaha/nightcli?label=npm)](https://www.npmjs.com/package/@nirajshaha/nightcli)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An AI coding agent that lives in your terminal — with a web dashboard for sessions, credits and billing.

**Live:** [Web dashboard](https://nightcli-web.vercel.app) · [API health](https://nightcli-api-niraj.onrender.com/healthz) · [npm package](https://www.npmjs.com/package/@nirajshaha/nightcli) · [Walkthrough video](packages/web/public/walkthrough.mp4)

![NightCLI landing page](docs/screenshots/landing.png)

## What it is

NightCLI is a full, working AI coding assistant with three surfaces on one API:

- **CLI** (`packages/cli`) — an [OpenTUI](https://github.com/sst/opentui) + React terminal app. `bunx @nirajshaha/nightcli`, browser sign-in with Clerk OAuth + PKCE, **Plan** (read-only) and **Build** (reads, edits, runs commands) modes, saved sessions.
- **API** (`packages/server`) — Hono + Bun. Streams AI replies via the Vercel AI SDK (default `gemini-3.5-flash-lite`, plus Gemini/Groq free-tier models), meters credits per reply, proxies Polar checkout and the billing portal, and exposes a typed RPC contract to the web app.
- **Web dashboard** (`packages/web`) — Next.js 16.5 App Router, Tailwind CSS v4, shadcn (Base UI), Clerk, SWR. Landing page, sign-in/up, **Overview**, **Sessions** with transcripts, **Credits & Billing**, **Settings**; dark + light themes; responsive from 375 px up.

Public demo notes: **Polar runs in sandbox** (test card `4242 4242 4242 4242`, no real charges) and the API only carries free-tier Gemini + Groq keys. The Render Free instance sleeps after ~15 min idle, so the first request after a quiet period can take 30–60 s.

## Try it

**From the terminal** (needs [Bun](https://bun.sh) ≥ 1.5):

```bash
bunx @nirajshaha/nightcli
```

Then inside the CLI:

1. `/login` — opens your browser, signs in with Clerk, returns to the terminal.
2. `/upgrade` — opens Polar **sandbox** checkout (1,000 test credits, $20 test charge, card `4242 4242 4242 4242`, any future date/CVC, no real money).
3. `/new` — start a chat. `/agents` switches **Plan** ↔ **Build**; `/models` picks a model; `/sessions` reopens older chats; `/usage` opens the billing portal; `/exit` quits.

**On the web:** open <https://nightcli-web.vercel.app>, create an account, and you land on the dashboard. The CLI and dashboard share the same Clerk account and credit balance.

## Screenshots

| Overview | Sessions list |
|---|---|
| ![Dashboard overview](docs/screenshots/dashboard.png) | ![Sessions list](docs/screenshots/sessions.png) |

| Transcript (model, tool calls, credits, tokens) | Credits & billing |
|---|---|
| ![Session transcript](docs/screenshots/session-transcript.png) | ![Billing](docs/screenshots/billing.png) |

| Settings (Clerk profile) | Polar sandbox checkout |
|---|---|
| ![Settings](docs/screenshots/settings.png) | ![Polar checkout](docs/screenshots/polar-checkout.png) |

| Mobile — dashboard | Mobile — sessions | Mobile — transcript |
|---|---|---|
| ![Mobile dashboard](docs/screenshots/mobile-dashboard.png) | ![Mobile sessions](docs/screenshots/mobile-sessions.png) | ![Mobile transcript](docs/screenshots/mobile-transcript.png) |

The landing page includes a **33-second silent walkthrough** ([`packages/web/public/walkthrough.mp4`](packages/web/public/walkthrough.mp4)), recorded on the live production site: landing → Overview → Sessions → transcript → Credits & Billing. A 1600×900 poster is used as the video thumbnail and Open Graph image.

## Architecture

```mermaid
flowchart LR
  U[User] --> CLI["NightCLI CLI<br/>OpenTUI + Bun<br/>npm @nirajshaha/nightcli"]
  U --> WEB["Web dashboard<br/>Next.js 16.5 + Clerk<br/>Vercel Hobby"]

  CLI -->|"Clerk OAuth token (PKCE)"| API["Hono API<br/>Bun + Docker<br/>Render Free"]
  WEB -->|"Clerk session token<br/>CORS allowlist"| API

  API --> DB[(Neon Postgres<br/>Prisma 7)]
  API --> CLERK[Clerk dev instance<br/>OAuth + sessions]
  API --> POLAR[Polar sandbox<br/>credits + portal]
  API --> AI["Gemini + Groq<br/>free-tier keys"]
  API --> SENTRY[Sentry<br/>API errors]

  GH["GitHub Actions<br/>CI + Deploy"] -->|"sha-* + latest"| GHCR[(GHCR image)]
  GH -->|"deploy hook after green CI"| API
  GH -->|"PR checks + Vercel deploy"| WEB
  UP[UptimeRobot<br/>5-min checks] -.-> API
  UP -.-> WEB
```

Everything runs on free tiers: **Render** Free (API Docker container, Singapore), **Neon** Free Postgres, **Vercel** Hobby (web), **Clerk** development instance (auth), **Polar** sandbox (payments), **Sentry** free (API errors only), **UptimeRobot** free (two 5-min monitors). See ADRs [001](docs/adr/001-keep-bun-hono-stack.md) and [002](docs/adr/002-deploy-topology.md).

### Repo layout

| Path | What |
|---|---|
| `packages/cli` | Terminal UI: OpenTUI + React screens, `api-client.ts` (Hono RPC), OAuth PKCE login, local tools, npm build |
| `packages/server` | Hono API: auth relay, sessions, chat streaming, credits/Polar, rate limits, Sentry, tests |
| `packages/web` | Next.js 16.5 landing + dashboard (`app/`, `components/`, `lib/`, `public/`), Vercel config |
| `packages/shared` | Model list + pricing, modes, tool schemas (`SUPPORTED_CHAT_MODELS`, `toolInputSchemas`) |
| `packages/database` | Prisma schema (`Session` with JSON `messages`), migrations, generated client |
| `docs/` | [ADRs](docs/adr/), [deploy guide](docs/deploy.md), [runbook](docs/runbook.md), [security review](docs/security.md), [learning log](docs/learning-log.md), [screenshots](docs/screenshots/), [retro](docs/retro.md), [resume bullets](docs/resume-bullets.md) |
| `.github/` | `workflows/ci.yml`, `workflows/deploy.yml`, `dependabot.yml` |
| `docker-compose.yml` | Local Postgres 17 (host `127.0.0.1:5433`) + API container |

## Run locally

Prerequisites: [Bun](https://bun.sh) 1.5+, Docker Desktop (for local Postgres), and your own keys from Clerk, Polar sandbox, Google AI Studio and/or Groq (or skip the providers you don't need).

```bash
cp .env.example .env        # 1. add your keys (see Environment variables below)
bun install                 # 2. install workspace deps (postinstall runs prisma generate)
bun run dev:server          # 3. API on http://localhost:3000
```

Optional next commands:

```bash
# Database: local Postgres on 127.0.0.1:5433, then apply migrations
docker compose up -d postgres
cd packages/database && DIRECT_URL=postgresql://nightcli:nightcli@127.0.0.1:5433/nightcli bun x prisma migrate deploy

# Web dashboard (http://localhost:3001) — copy packages/web/.env.example → packages/web/.env.local first
bun run dev:web

# Or the whole API stack (Postgres + API container) with Docker
docker compose up --build

# CLI from source
bun run dev:cli

# Checks
bun run typecheck && bun run test && bun run lint:web && bun run build
```

`docker compose up --build` reads `CLERK_*`, `POLAR_*` and AI keys from your local `.env`; `HOST_PORT=3001 docker compose up --build` if port 3000 is busy.

## Environment variables

Names only — values live in local `.env` (API/CLI) and `packages/web/.env.local` (web), never in git. Templates: [`.env.example`](.env.example) and [`packages/web/.env.example`](packages/web/.env.example).

**API (`packages/server`)**

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres URL (Neon pooled URL is fine) |
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` | yes | Clerk backend verification for OAuth + session tokens |
| `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_CREDITS_METER_ID` | yes | Polar sandbox credits checkout, portal, balance and usage events |
| `POLAR_SERVER` | no | `sandbox` (default) or `production` |
| `PORT` | no | API port (default `3000`) |
| `CORS_ORIGIN` | no | Comma-separated browser origins allowed to call the API (web dashboard) |
| `DIRECT_URL` | no | Non-pooled Postgres URL for Prisma migrations only |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | no | Free-tier demo models (`GROQ_GEMINI_KEY` is accepted as a fallback) |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | no | Local-only models; not set on the public server |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT` | no | Error reporting (release = `RENDER_GIT_COMMIT`); without a DSN Sentry is a no-op |
| `SENTRY_RELEASE` | no | Local override for the Sentry release (Render injects `RENDER_GIT_COMMIT`) |

**CLI** (`API_URL`, `CLERK_FRONTEND_API`, `CLERK_OAUTH_CLIENT_ID`) — all optional; public demo defaults are baked into the npm package, env vars override them for local development.

**Web (`packages/web`)** — `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (server-only, never `NEXT_PUBLIC_`), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`.

## API surface

All routes except `/healthz`, `/version`, `/readyz`, `/auth/callback` and `/billing/success` require `Authorization: Bearer <token>` (Clerk OAuth token from the CLI or Clerk session token from the web dashboard).

| Route | Auth | What it does |
|---|---|---|
| `GET /healthz` | — | Liveness: `{ "status": "ok" }` |
| `GET /version` | — | `{ commit, monitoring: { sentry } }` — deployed git SHA (Render) + whether Sentry is active |
| `GET /readyz` | — | DB readiness via `SELECT 1`, cached 10 s; `503` when Neon is unreachable |
| `GET /auth/callback` | — | CLI OAuth relay: redirects to `http://localhost:<port>/callback` (port integer 1024–65535) |
| `GET /sessions?limit&offset` | bearer | Caller's sessions, newest first, as summaries `{ id, title, createdAt, updatedAt, messageCount, model, mode, creditsUsed }` (`limit` 1–100 default 50, `offset` 0–10000) |
| `POST /sessions` | bearer | Create a session (`title` 1–200 chars) |
| `GET /sessions/:id` | bearer | Session transcript (owner only); `404` for anyone else |
| `POST /chat` | bearer | Stream an AI reply as an AI SDK UI message stream; saves messages + usage/credits, ingests a Polar usage event |
| `GET /billing/balance` | bearer | `{ credits }` from Polar |
| `POST /billing/checkout` | bearer | `{ url }` — Polar sandbox checkout for the signed-in user |
| `POST /billing/portal` | bearer | `{ url }` — Polar customer portal session |
| `GET /billing/success` | — | Post-checkout confirmation page with a link back to the dashboard (plain text if `CORS_ORIGIN` is unset) |

**Abuse controls** (in-memory per Render instance, documented in [`docs/security.md`](docs/security.md)): `POST /chat` 20/min per user + 100/day per user + 300/day globally; `POST /sessions` 20/min; `POST /billing/checkout` 3/hour; `POST /billing/portal` 10/min; `GET /billing/balance` 60/min; `429` responses carry `Retry-After`. Input caps: 1 MB request body, title ≤ 200 chars, chat ≤ 100 messages and ≤ 200,000 chars of JSON. Every response carries `X-Request-Id`; request logs are one-line JSON.

**How credits work:** 1 credit is a usage unit pegged to $0.01 of model cost. Each assistant reply is priced from its token usage at the model's published rate, rounded up with a minimum of 1 credit, stored in the assistant message metadata (`usage`, `credits`), and reported to Polar with an idempotent event id (`chat-message:<messageId>`). The Polar sandbox pack is 1,000 test credits for a $20 test charge — no real money; credits have no cash value. Sessions show `creditsUsed` and the transcript shows per-reply credits, duration and tokens.

## Web dashboard

Stack: Next.js 16.5.3 (App Router, Turbopack), React 19.3.1, Tailwind CSS v4, shadcn preset `base-nova` (Base UI), Clerk 7.15.3 (`@clerk/themes` dark surface + custom popover/appearance), SWR 2.5, lucide-react, `next-themes`, and the typed Hono RPC client `hc<AppType>`.

| Route | What |
|---|---|
| `/` | Landing page: hero with terminal mock, walkthrough video modal, features, quickstart, CTA |
| `/sign-in`, `/sign-up` | Clerk auth (same account as the CLI) |
| `/dashboard` | Overview: credits, sessions, messages, models, recent sessions, 7-day activity, Buy credits / Billing portal |
| `/dashboard/sessions` | Paginated session list (10/page) with model, mode, time, messages and credits |
| `/dashboard/sessions/[id]` | Transcript: user/assistant bubbles, tool calls, reasoning, per-reply credits, duration, tokens |
| `/dashboard/billing` | Live balance, Polar sandbox checkout + portal, how credits work |
| `/dashboard/settings` | Account summary (Clerk `currentUser()`) + `<UserProfile />` (catch-all route for profile tabs) |
| `/preview` | Dev-only demo dashboard (`?view=overview\|sessions\|session\|billing`); `404` in production |

Auth model: `src/proxy.ts` runs `clerkMiddleware()` (Next 16 proxy convention); each dashboard layout/page calls `await auth.protect()`. The browser gets a Clerk session token with `getToken()` and sends it as `Authorization: Bearer …`; the API accepts both CLI OAuth tokens and web session tokens. `vercel.json` pins the workspace install to Bun 1.5.0 for Vercel's build container.

## Testing, CI and CD

- **93 tests** (`bun test`, 8 test files) across the CLI, server and shared packages: credits math (pricing, rounding, float-noise guard), route tests via `app.request()` with fakes for DB, Polar, Clerk and the AI SDK stream, rate limits + daily caps, readiness cache, env validation, auth callback relay, per-reply usage/credit persistence, Sentry option/capture helpers and CLI config.
- **CI** (`.github/workflows/ci.yml`): gitleaks (full history, `.gitleaks.toml`) → frozen `bun install` → `bun audit --production --audit-level=high` → typecheck → tests → web lint → build.
- **Deploy** (`.github/workflows/deploy.yml`):
  - On **PRs**: build the server image, Trivy scan HIGH/CRITICAL fixed-only — no push, no deploy.
  - On **push to `main`** / manual dispatch: push `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest` → POST the Render deploy hook (`RENDER_DEPLOY_HOOK_URL` secret) → poll `GET /version` every 10 s (max 6 min) until it reports **this workflow's commit SHA** and `/healthz` is 200 → smoke-test `/healthz` 200, `/readyz` 200, `/sessions` 401 and the Vercel-origin CORS preflight 204.
  - Render Auto-Deploy is off; the hook is the only API production trigger. Vercel auto-deploys the web app from `main`.
- **Dependabot** (`.github/dependabot.yml`): weekly updates for `bun` (minor/patch grouped), `github-actions` (minor/patch grouped) and `docker`.
- **Observability**: Sentry (API errors, release = git SHA, no PII, no tracing) and UptimeRobot (API `/healthz` + web URL every 5 min, email alerts). Runbook: [`docs/runbook.md`](docs/runbook.md).

## Security

Details and remaining risks: [`docs/security.md`](docs/security.md). Highlights:

- Clerk tokens validated per request (OAuth + session tokens only); every session query is scoped by `userId` (cross-user access tests return 404/401).
- CLI login uses OAuth Authorization Code + PKCE with a loopback redirect; the API `/auth/callback` is only a relay to `localhost:<port>` (integer 1024–65535); the CLI verifies the state nonce and stores its token owner-only in `~/.nightcli/auth.json`.
- CORS is an explicit origin allowlist (`CORS_ORIGIN`), not a security boundary; bearer auth + ownership checks + rate limits protect the API.
- `zod` env validation at boot, 1 MB body limit, secure headers, sanitized `X-Request-Id`, generic 500s and generic stream errors (details only in logs/Sentry), no prompts or tokens in Sentry context.
- Supply chain: gitleaks, production dependency audit gate, Trivy scan on the built image, `apk upgrade` in the runtime stage (13 HIGH Alpine CVEs fixed), non-root `app` user, Dependabot.
- No secrets in git: `.env*` ignored, `.env.example` lists names only.

## Design decisions (and trade-offs)

| Decision | Why | Trade-off |
|---|---|---|
| Keep the existing Bun + Hono + OpenTUI monorepo and add a Next.js dashboard ([ADR-001](docs/adr/001-keep-bun-hono-stack.md)) | Ship the existing service instead of rewriting it; one lockfile, shared types via Hono RPC | Web build type-checks workspace packages outside its root; Bun is less common than Node in big companies |
| Render Free API + Neon Free Postgres + Vercel Hobby web ([ADR-002](docs/adr/002-deploy-topology.md)) | $0 managed hosting with real deploys, HTTPS, logs and rollbacks; same Docker image reusable in GHCR/k8s/ECS | Render sleeps when idle (30–60 s cold start); in-memory limits are single-instance |
| Direct browser → API with Clerk session token | One API for CLI + web, no BFF duplication | Needs `CORS_ORIGIN` on Render (set to the Vercel origin) |
| Credits priced per token and stored on each assistant message | Usage and credits survive reloads; dashboard shows real cost per session | Pre-existing messages show 0 credits (recorded from 25 Dec 2026 onward) |
| Clerk development instance + Polar sandbox | Real auth and checkout flows at $0 and no real charges | Clerk dev has a 100-user cap and a "Development mode" badge; sandbox credits have no cash value |
| Sentry server-only, errors only | Plan scope: "server only is enough"; avoids shipping source maps/browser SDK | Web client errors stay in Vercel logs |
| `/version` commit check in CD | A Render hook responds before the new instance is live; polling health alone can pass on the old build | Adds ~30–60 s to the Deploy job while it waits for the new SHA |

## Known limitations (honest notes)

- **Render Free** spins down after 15 min idle, so the first request can take 30–60 s; rate limits/daily budgets are in-memory on one instance and reset on restart.
- **Credits race:** `requireCreditsBalance` checks balance > 0 before streaming; concurrent requests can overspend by a small amount. A reservation model would fix it.
- **CLI Build mode trust:** model tool calls (`readFile`, `listDirectory`, `glob`, `grep`, `writeFile`, `editFile`, `bash`) execute using the permissions and environment of the folder where you started the CLI; there is no confirmation prompt and the `..` path guard is lexical. Use **Plan** mode or trusted folders.
- **CLI npm `0.1.0`** was published before the December dependency upgrades (it still bundles older `zod`/`react-router`); the server and container are patched. Republishing as `0.1.1` is pending npm staged-publish approval.
- **Clerk dev instance** (100-user cap, dev keys) and **Polar sandbox** (test cards only) are intentional for the public demo.
- **Sentry** covers API server errors only (errors, no tracing, no PII); browser-side errors are not collected. **UptimeRobot** checks every 5 minutes; a cold-start wake-up can produce one slow check.
- **Optional labs deferred:** Kubernetes (kind/k3s) and AWS (ECS Fargate) labs from the original plan were deferred to keep the close-out focused; the GHCR image and Dockerfile are ready for them.
- A synthetic Clerk test user (`nightcli.demo+clerk_test@example.com`) with sandbox sessions/credits exists in the dev instance for smoke tests; no credentials are stored in this repo.

## Resume bullets & docs

Six truthful resume bullets, interview talking points and "don't overclaim" notes: [`docs/resume-bullets.md`](docs/resume-bullets.md). Retro (what went well, surprises, five things to do differently): [`docs/retro.md`](docs/retro.md). Launch post draft: [`docs/launch-post.md`](docs/launch-post.md).

**More docs:** [Deploy guide](docs/deploy.md) · [Runbook](docs/runbook.md) · [Security review](docs/security.md) · [ADR-001](docs/adr/001-keep-bun-hono-stack.md) · [ADR-002](docs/adr/002-deploy-topology.md) · [Web README](packages/web/README.md) · [CLI README](packages/cli/README.md) · [npm package](https://www.npmjs.com/package/@nirajshaha/nightcli) · [Learning log](docs/learning-log.md) · [Screenshots](docs/screenshots/)

## License

MIT © 2026 Niraj Shaha — see [LICENSE](LICENSE).
