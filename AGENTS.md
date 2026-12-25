# NightCLI — Agent Guide (read first every session)

NightCLI is a terminal AI chat app: a **CLI** (OpenTUI + React on Bun), an **API** (Hono + Bun), **Postgres** (Prisma 7 via `@prisma/adapter-pg`), **Clerk** login (OAuth token trust), **Polar** credits (sandbox) and **AI SDK 6** providers (OpenAI/Anthropic kept for local use; Gemini + Groq free-tier for the public demo).

Workspace root: `C:\Users\niraj\projects` (shared roadmap in `..\plan\00-master-plan.md`, status in `..\PORTFOLIO.md`).

## Layout

| Path | What |
|---|---|
| `packages/cli` | Terminal UI (`src/index.tsx`, screens, providers). Reads `API_URL`, `CLERK_FRONTEND_API`, `CLERK_OAUTH_CLIENT_ID` from env (root `.env` locally; baked defaults later in Session 6b). |
| `packages/server` | Hono API: `/auth/callback`, `/sessions`, `/chat`, `/billing/*`. `src/lib/models.ts` = provider resolvers. Accepts Clerk `oauth_token` (CLI) and `session_token` (web). |
| `packages/web` | Next.js 16.5 App Router dashboard + landing page (Tailwind v4, shadcn Base UI, Clerk 7, SWR, typed `hc<AppType>` client). Env in `packages/web/.env.local` (`.env.example` lists names). `src/proxy.ts` = `clerkMiddleware()`; dashboard layout/pages call `auth.protect()`. `/preview` = dev-only demo-data dashboard (404 in prod), used for screenshots/video. |
| `packages/shared` | `SUPPORTED_CHAT_MODELS` + `DEFAULT_CHAT_MODEL_ID` (`src/models.ts`), modes + tool contracts (`src/schemas.ts`), tests. |
| `packages/database` | Prisma schema (`prisma/schema.prisma`), migrations (`prisma/migrations/`), `prisma.config.ts` and `src/client.ts` (`db`). Runtime uses `DATABASE_URL` (Neon pooled is fine); migrations use `DIRECT_URL` (Neon direct: remove `-pooler` from host), falling back to `DATABASE_URL`. |

## Commands (from repo root)

| Command | What it does |
|---|---|
| `bun install` | Install workspace deps (postinstall runs `prisma generate`; needs `DATABASE_URL`, even a dummy one). |
| `bun run dev:server` | API on `http://localhost:3000` (hot reload). |
| `bun run dev:cli` | Terminal UI (re-run after changing shared/server types). |
| `bun run dev:web` | Next.js dashboard/landing on `http://localhost:3001` (needs `packages/web/.env.local`; API on :3000 with `CORS_ORIGIN=http://localhost:3001`). |
| `bun run typecheck` | `tsc --noEmit` for shared, server, cli, web (TypeScript 7 for root, 5.x for web). |
| `bun run test` | `bun test` (93 tests across shared, server, database). |
| `bun run lint:web` | ESLint for `packages/web`. |
| `bun run build` | `build:cli` + `build:server` + `build:web` (`next build` needs Clerk env values; CI uses dummy build-time ones — no Clerk calls at build). |
| GitHub Actions `Deploy` | PR: build server image + Trivy scan only. `main`/manual: push `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest`, POST Render deploy hook, wait for `/version` == `github.sha`, smoke-test live API. Render auto-deploy is off. See `docs/deploy.md`. |
| `docker build -f packages/server/Dockerfile -t nightcli-api:local .` | Build the API image from the repo root. |
| `docker compose up --build` | Postgres 17 (host `127.0.0.1:5433`) + API image (host `127.0.0.1:3000`; set `HOST_PORT=3001` if 3000 is busy). `docker compose down` stops it; DB data stays in the `pgdata` volume. |
| `bun x prisma migrate dev --name <name>` | Run inside `packages/database`. Creates a new migration from schema changes and applies it to a **dev** DB. For local Docker Postgres: `$env:DIRECT_URL="postgresql://nightcli:nightcli@127.0.0.1:5433/nightcli"` (compose postgres must be running; host port 5433). Commit the new `prisma/migrations/` folder. |
| `bun x prisma migrate deploy` | Run inside `packages/database`. Applies pending migrations. Uses `DIRECT_URL` from `.env` (Neon direct) unless overridden. Already baselined: Neon has `20261224112713_init` recorded in `_prisma_migrations`; check with `bun x prisma migrate status`. |

## Env (names only — values live in local `.env`, never committed)

Validated at boot by `src/env.ts` (parsed once in `src/config.ts`); missing/invalid values fail fast with a list.
- Required: `DATABASE_URL` (Postgres URL; runtime uses this — Neon pooled is fine), `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_CREDITS_METER_ID`.
- Defaults: `PORT` (3000), `POLAR_SERVER` (`sandbox`).
- Optional: `DIRECT_URL` (direct non-pooled URL, used only by Prisma migrations), `CORS_ORIGIN` (comma-separated browser origins), AI keys `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` / `GROQ_API_KEY` (falls back to legacy `GROQ_GEMINI_KEY`), observability `SENTRY_DSN` / `SENTRY_ENVIRONMENT` (optional; release = `RENDER_GIT_COMMIT`, errors only, no PII).
- CLI needs: `API_URL`, `CLERK_FRONTEND_API`, `CLERK_OAUTH_CLIENT_ID`.
- Web needs (`packages/web/.env.local`): `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, **server-only** `CLERK_SECRET_KEY` (required by `auth()` / `auth.protect()`), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_CLERK_*_FALLBACK_REDIRECT_URL`. Never prefix the secret key with `NEXT_PUBLIC_`.
- CI uses a dummy `DATABASE_URL` only so `prisma generate` can load `prisma.config.ts`; `app.test.ts` sets its own fake env before importing the app. The build step sets syntactically valid dummy Clerk keys for `next build` (prerendering constructs `ClerkProvider` but makes no Clerk calls).

## Endpoints (public)

- `GET /healthz` — liveness: `200 { status: "ok" }`, no dependencies.
- `GET /version` — deploy metadata: `200 { commit: "<RENDER_GIT_COMMIT>" | null, monitoring: { sentry: boolean } }` (commit is hex-validated; Render injects it). The Deploy workflow polls `commit` to confirm the new commit is live; `monitoring.sentry` shows whether Sentry is initialised.
- `GET /readyz` — readiness: cached `SELECT 1` for 10 s; `200` ok or `503 { status: "error", checks: { database: "error" } }`.
- Everything else: `/auth/*`, `/billing/*`, `/sessions/*`, `/chat/*`. Middleware order: request id → JSON request log → secureHeaders → 1 MB body limit → CORS (only if `CORS_ORIGIN` set). Every response has `X-Request-Id`.
- **Abuse limits** (`src/middleware/rate-limit.ts`, in-memory per instance, 429 + `Retry-After`): `POST /chat` 20/min per user + 100/day per user + 300/day globally; `POST /sessions` 20/min; `POST /billing/checkout` 3/h; `POST /billing/portal` 10/min; `GET /billing/balance` 60/min. Input caps: title 1–200 chars (trimmed), chat ≤ 100 messages and ≤ 200,000 chars JSON. Details and remaining gaps in `docs/security.md`.
- Dashboard additions (Session 8–9): `GET /billing/balance` → `{ credits }`; `GET /sessions?limit&offset` → summaries `{ id, title, createdAt, updatedAt, messageCount, model, mode, creditsUsed }` (query parsed manually so Hono RPC `$get()` stays arg-free for the CLI; limit 1–100 default 50, offset 0–10000); `GET /sessions/:id` → the caller's session including `messages` (used by the transcript page); `POST /chat` returns a friendly 400 for models whose provider key is missing (`isChatModelConfigured`), a generic stream `onError` message (details logged as `chat_stream_failed`), passes `generateMessageId` (real assistant message ids), and on finish resolves `await result.totalUsage`, stores `usage` + `credits` in the saved assistant message metadata, and ingests the Polar usage event; `/auth/callback` port must be an integer 1024–65535. Web routes: `/dashboard` (Overview), `/dashboard/sessions` (paged list, 10/page), `/dashboard/sessions/[id]` (transcript), `/dashboard/billing` (balance + Polar actions), `/dashboard/settings` (account card + Clerk `<UserProfile />`); `/preview?view=overview|sessions|session|billing` = dev-only demo views (404 in prod).

## Rules

- **Explain in simple English** (short sentences, everyday examples) before changing code; one session per sitting.
- **Branch → PR → green CI → squash merge.** Do not push to `main` directly. Branch names `feat/...`, `fix/...`, `chore/...`, `docs/...`; Conventional Commit messages.
- **No secrets in Git, tests or docs.** Never paste keys/tokens; `.env` stays local; `.env.example` lists names only. Run gitleaks when touching secrets/config.
- **Keep existing Anthropic/OpenAI model entries unchanged.** New models need a pricing entry (credits math uses it).
- **Tests:** AI calls are mocked/faked in CI; real-key checks are manual. `app.request()` for Hono route tests (Session 2).
- **Public demo plan:** Render Free API + Neon Postgres + Polar sandbox + Gemini/Groq free-tier keys only on the server; Clerk dev instance; CLI published to npm in Session 6b.

## Current state (update when the phase changes)

- `main` is at the Session 3b + Session 1 squash merge (`4bf2185`, PR #12): free Gemini + Groq models (`gemini-3.5-flash-lite` default) and baseline CI (`ci.yml`, `typecheck`/`test`/`build`, 4 smoke tests).
- `main` is protected: PR required (0 approvals — solo repo), `ci` check required and must be up to date, linear history, no force push/delete, enforced for admins. **Never push to `main` directly.**
- **Project 1 complete — v1.0.0 (25 Dec 2026).** All planned sessions 0–12 + 15 are done; optional Sessions 13 (k8s) and 14 (AWS lab) are deferred. Remaining work is Project 2 SupportDesk (next) and Project 3 StudyShelf; after those, README polish/demos can be revisited if desired.
- Session 6b done: CLI published as **`@nirajshaha/nightcli@0.1.0`** (install `bunx @nirajshaha/nightcli`); Node runtime deps: react-router + platform OpenTUI native packages. Security audit + dependency fixes in `docs/security.md`. Republish as `0.1.1` later.
- **Session 7 done (25 Dec 2026):** mock interview Q&A at `..\qa\nightcli\session-07-interview-qa.md` (outside repo); defects folded into Session 8 / later.
- **Session 8 done (25 Dec 2026):** `packages/web` Next.js dashboard scaffold + modern dark SaaS landing with walkthrough video; Clerk sign-in/up, protected `/dashboard` Overview, Clerk `<UserProfile />` settings; API additions (balance endpoint, session summaries + pagination, `session_token` auth, friendly model/stream errors, callback port validation); web lint/typecheck/build in CI; Dockerfile copies web manifest.
- **Session 9 done (25 Dec 2026):** full dashboard screens — Sessions list (pagination via `GET /sessions?limit&offset`, model/mode/time/messages/credits) + transcript page `/dashboard/sessions/[id]`; Credits & Billing page; Settings account summary + `<UserProfile />`; Overview rows link to transcripts; `/preview?view=…` demo views + favicon. Server records usage + credits per assistant reply (`await result.totalUsage`, `generateMessageId`), `GET /sessions` includes `creditsUsed`, credits float-noise fix; **88 tests**.
- **Session 10 done (25 Dec 2026):** **web live at https://nightcli-web.vercel.app** (Vercel Hobby project `nightcli-web`, Git `main`, Root Directory `packages/web`, 8 env vars incl. server-only `CLERK_SECRET_KEY`; `vercel.json` pins Bun 1.5.0 via `bunx bun@1.5.0 install --frozen-lockfile` + dummy `DATABASE_URL` for `prisma generate`). Render **`CORS_ORIGIN=https://nightcli-web.vercel.app`** set; `/billing/success` is an HTML page with a Back-to-dashboard link. Live journey verified: real-browser sign-up → Polar sandbox checkout ($20 test charge, 1,000 credits, test card 4242…) → API chat with `gemini-3.5-flash-lite` saved usage + 1 credit (balance 999 → 996 with 4 smoke sessions) → Overview/Sessions/Transcript/Billing/Settings show live data, zero console errors. Billing copy aligned with the sandbox pack; transcript renders basic Markdown; live walkthrough video (33 s) + poster replaced; production screenshots in `docs/screenshots/`; **ADR-001** (`docs/adr/001-keep-bun-hono-stack.md`) and **ADR-002** (`docs/adr/002-deploy-topology.md`) written; `docs/deploy.md` has Vercel settings/env/CORS/journey/troubleshooting. Synthetic Clerk test user `nightcli.demo+clerk_test@example.com` exists in the dev instance (test-only; no creds in repo).
- **Session 11 done (25 Dec 2026):** CD pipeline live — `.github/workflows/deploy.yml` (push `main` / PR / dispatch): PRs build the server image + Trivy scan (no push, deploy skipped); `main`/dispatch pushes `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest` (public), calls `RENDER_DEPLOY_HOOK_URL` repo secret, polls `GET /version` until `commit == github.sha` + `/healthz` 200, then smoke-tests `/healthz` 200, `/readyz` 200, `/sessions` 401, Vercel CORS preflight 204. `GET /version` reads `RENDER_GIT_COMMIT`; runtime image runs `apk upgrade --no-cache` (fixed 13 HIGH Alpine CVEs; Trivy clean); `ci.yml` adds gitleaks + `bun audit --production --audit-level=high`; `.github/dependabot.yml` (bun/github-actions/docker weekly, minor/patch grouped); Render auto-deploy off (hook only). Verified on merge `b8028b1` + a follow-up docs PR; **89 tests**; GHCR anonymous pull OK.
- **Session 12 done (25 Dec 2026):** observability + runbook — Sentry server SDK (`@sentry/bun@11.29.0`, optional `SENTRY_DSN`, release = `RENDER_GIT_COMMIT`, errors only, `sendDefaultPii: false`, captures unhandled + stream/provider + credits/usage + Polar errors with request_id/user/area/model/session context only; `/version` includes `monitoring.sentry`), org `nightcli` + project `nightcli-api` (verification event `BUN-1` received), DSN in Render env; UptimeRobot 5-min HTTP monitors with email alerts for API `/healthz` and web URL; `docs/runbook.md`; deploy/security/env docs; **93 tests**.
- **Session 15 done (25 Dec 2026):** published **v1.0.0** — root `README.md` rewritten (badges, live links, Mermaid architecture, repo layout, 3-command local run, hosted CLI quickstart, env table, API surface + limits, dashboard routes, testing/CI/CD, security, decisions, honest limitations, screenshot table, 33 s walkthrough, docs index); root `LICENSE` (MIT); `docs/resume-bullets.md`, `docs/retro.md`, `docs/launch-post.md`; PROGRESS complete; annotated git tag `v1.0.0`; **93 tests**, CI + CD green.
- **Next:** Project 2 **SupportDesk Session 1** (new repo/folder `C:\Users\niraj\projects\supportdesk`, Spring Boot 4.2 multi-module Maven + Spring AI; read `..\plan\00-master-plan.md` §5 and the workspace root `AGENTS.md` ritual). NightCLI stays live at https://nightcli-web.vercel.app · https://nightcli-api-niraj.onrender.com (maintenance = deploy workflow + runbook).
