# NightCLI — Agent Guide (read first every session)

NightCLI is a terminal AI chat app: a **CLI** (OpenTUI + React on Bun), an **API** (Hono + Bun), **Postgres** (Prisma 7 via `@prisma/adapter-pg`), **Clerk** login (OAuth token trust), **Polar** credits (sandbox) and **AI SDK 6** providers (OpenAI/Anthropic kept for local use; Gemini + Groq free-tier for the public demo).

Workspace root: `C:\Users\niraj\projects` (shared roadmap in `..\plan\00-master-plan.md`, status in `..\PORTFOLIO.md`).

## Layout

| Path | What |
|---|---|
| `packages/cli` | Terminal UI (`src/index.tsx`, screens, providers). Reads `API_URL`, `CLERK_FRONTEND_API`, `CLERK_OAUTH_CLIENT_ID` from env (root `.env` locally; baked defaults later in Session 6b). |
| `packages/server` | Hono API: `/auth/callback`, `/sessions`, `/chat`, `/billing/*`. `src/lib/models.ts` = provider resolvers. |
| `packages/shared` | `SUPPORTED_CHAT_MODELS` + `DEFAULT_CHAT_MODEL_ID` (`src/models.ts`), modes + tool contracts (`src/schemas.ts`), tests. |
| `packages/database` | Prisma schema (`prisma/schema.prisma`), migrations (`prisma/migrations/`), `prisma.config.ts` and `src/client.ts` (`db`). Runtime uses `DATABASE_URL` (Neon pooled is fine); migrations use `DIRECT_URL` (Neon direct: remove `-pooler` from host), falling back to `DATABASE_URL`. |

## Commands (from repo root)

| Command | What it does |
|---|---|
| `bun install` | Install workspace deps (postinstall runs `prisma generate`; needs `DATABASE_URL`, even a dummy one). |
| `bun run dev:server` | API on `http://localhost:3000` (hot reload). |
| `bun run dev:cli` | Terminal UI (re-run after changing shared/server types). |
| `bun run typecheck` | `tsc --noEmit` for shared, server, cli (TypeScript 7). |
| `bun run test` | `bun test` (currently `packages/shared/src/models.test.ts`; real tests come in Session 2). |
| `bun run build` | `build:cli` + `build:server` (bundles into `dist/`, ignored by git). |
| `docker build -f packages/server/Dockerfile -t nightcli-api:local .` | Build the API image from the repo root. |
| `docker compose up --build` | Postgres 17 (host `127.0.0.1:5433`) + API image (host `127.0.0.1:3000`; set `HOST_PORT=3001` if 3000 is busy). `docker compose down` stops it; DB data stays in the `pgdata` volume. |
| `bun x prisma migrate dev --name <name>` | Run inside `packages/database`. Creates a new migration from schema changes and applies it to a **dev** DB. For local Docker Postgres: `$env:DIRECT_URL="postgresql://nightcli:nightcli@127.0.0.1:5433/nightcli"` (compose postgres must be running; host port 5433). Commit the new `prisma/migrations/` folder. |
| `bun x prisma migrate deploy` | Run inside `packages/database`. Applies pending migrations. Uses `DIRECT_URL` from `.env` (Neon direct) unless overridden. Already baselined: Neon has `20261224112713_init` recorded in `_prisma_migrations`; check with `bun x prisma migrate status`. |

## Env (names only — values live in local `.env`, never committed)

Validated at boot by `src/env.ts` (parsed once in `src/config.ts`); missing/invalid values fail fast with a list.
- Required: `DATABASE_URL` (Postgres URL; runtime uses this — Neon pooled is fine), `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_CREDITS_METER_ID`.
- Defaults: `PORT` (3000), `POLAR_SERVER` (`sandbox`).
- Optional: `DIRECT_URL` (direct non-pooled URL, used only by Prisma migrations), `CORS_ORIGIN` (comma-separated browser origins), AI keys `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` / `GROQ_API_KEY` (falls back to legacy `GROQ_GEMINI_KEY`).
- CLI needs: `API_URL`, `CLERK_FRONTEND_API`, `CLERK_OAUTH_CLIENT_ID`.
- CI uses a dummy `DATABASE_URL` only so `prisma generate` can load `prisma.config.ts`; `app.test.ts` sets its own fake env before importing the app.

## Endpoints (public)

- `GET /healthz` — liveness: `200 { status: "ok" }`, no dependencies.
- `GET /readyz` — readiness: cached `SELECT 1` for 10 s; `200` ok or `503 { status: "error", checks: { database: "error" } }`.
- Everything else: `/auth/*`, `/billing/*`, `/sessions/*`, `/chat/*`. Middleware order: request id → JSON request log → secureHeaders → 1 MB body limit → CORS (only if `CORS_ORIGIN` set). Every response has `X-Request-Id`.
- **Abuse limits** (`src/middleware/rate-limit.ts`, in-memory per instance, 429 + `Retry-After`): `POST /chat` 20/min per user + 100/day per user + 300/day globally; `POST /sessions` 20/min; `POST /billing/checkout` 3/h; `POST /billing/portal` 10/min. Input caps: title 1–200 chars (trimmed), chat ≤ 100 messages and ≤ 200,000 chars JSON. Details and remaining gaps in `docs/security.md`.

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
- Remaining plan sessions: 7 (revision), 8–10 (web dashboard), 11 (CD pipeline), 12 (observability + runbook; its rate-limit/budget part is now done early), 13 (k8s), 14 (AWS lab), 15 (publish).
- Session 6b done: CLI published as **`@nirajshaha/nightcli@0.1.0`** (install `bunx @nirajshaha/nightcli`); Node runtime deps: react-router + platform OpenTUI native packages. Security audit + dependency fixes in `docs/security.md`.
- **Security hardening done (S12a):** in-memory rate limits (chat 20/min, 100/day/user, 300/day global; sessions 20/min; checkout 3/h; portal 10/min), input caps (title ≤ 200, chat ≤ 100 msgs / 200k chars), `/readyz` cached 10 s; **75 tests**; limits documented in `docs/security.md` (still in-memory single instance; credits race and CLI tool-approval remain documented gaps).
- Next session: **Session 7 — revision day** (re-read notes, answer revision questions, fix anything flaky without new features), then Session 8 (Next.js dashboard scaffold).
