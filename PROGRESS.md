# Project 1 — NightCLI progress

Plan: `..\plan\00-master-plan.md` §4. One tick per session: **date + commit**.

| Session | Task | Status |
|---|---|---|
| 0 | Prep: run NightCLI locally (accounts for Neon/Render/Vercel/Sentry still to do later) | Done 24 Dec 2026 — running locally; accounts later |
| 1 | Repo hygiene + baseline CI (`ci.yml`, scripts, smoke test), gitleaks history scan, branch protection | **Done 24 Dec 2026** — PR #12 merged (`4bf2185`); CI green; `main` protected (requires PR + `ci` check, strict, admins included); gitleaks: 0 leaks in 17 commits |
| 2 | Real tests (credits logic, sessions/billing handlers via `app.request()`, auth mocking) | **Done 24 Dec 2026** — 33 tests pass (11 credits + 22 route tests + 4 model smoke); fakes for DB/Polar/Clerk; `app` exported for tests; branch `test/session-2-server-tests` |
| 3 | Env validation (`zod`), `/healthz` + `/readyz`, CORS, request-id, JSON logs, body limit | **Done 24 Dec 2026** — `env.ts`/`config.ts` fail fast; 54 tests pass; live `/healthz` 200 + `/readyz` 200; 1 MB body limit; CORS from `CORS_ORIGIN`; `PORT` from env |
| 3b | Free-tier Gemini + Groq models (decided early) | **Done 24 Dec 2026** — `cd231c1` on `feat/gemini-groq-models` (5 models tested with real keys) |
| 4 | Docker: multi-stage server Dockerfile, `.dockerignore`, compose with Postgres | **Done 24 Dec 2026** — image 254 MB (bundle 8.66 MB, non-root `app`, `HEALTHCHECK`); `docker compose up --build`: postgres + server healthy, `/healthz` 200, `/readyz` 200, 401/413 verified, logs JSON |
| 5 | Neon: project, branches, first Prisma migration + `migrate deploy` | **Done 24 Dec 2026** — Neon project already existed (`neondb`, 3 rows, schema created outside migrations); added `prisma/migrations/20261224112713_init`, `DIRECT_URL` support in `prisma.config.ts`, baselined Neon via `migrate resolve --applied`; fresh Docker DB proven with `migrate deploy` (idempotent) |
| 6 | Deploy API to Render (free-tier keys only), smoke-test docs | **Done 24 Dec 2026** — live at https://nightcli-api-niraj.onrender.com; Render Docker service (Singapore, Free, `/healthz`); `/healthz` 200, `/readyz` 200 (Neon), `/sessions` 401, auth relay 302/400 verified; Clerk redirect URI added; CLI login + chat against production confirmed working; `docs/deploy.md` written |
| 6b | CLI usable by others: baked defaults, npm package via Bun, user README | **Done 24 Dec 2026** — published **`@nirajshaha/nightcli@0.1.0`** (npm similarity guard blocked `nightcli`); clean bin shim, public defaults + env override, 57 tests; `bunx @nirajshaha/nightcli` works; tarball scanned clean; security review in `docs/security.md`, `bun audit fix` (71 advisories) + `.gitleaks.toml` |
| S12a | **Security hardening (pulled forward from Session 12)**: rate limits, daily budgets, input caps, `/readyz` cache | **Done 24 Dec 2026** — chat 20/min + 100/day/user + 300/day global, sessions POST 20/min, checkout 3/h, portal 10/min → 429 + `Retry-After`; title ≤ 200 chars; chat ≤ 100 msgs / ≤ 200k chars; `/readyz` cached 10 s; **75 tests** |
| 7 | Revision day + ADR-002 deploy topology | **Done 25 Dec 2026** — mock interview Q&A at `..\qa\nightcli\session-07-interview-qa.md` (outside repo, no code change); defects triaged: model/stream errors + callback port + dashboard API → Session 8, CLI tool confirmation + 0.1.1 republish → later, CI security checks → Session 11; ADR-002 deploy topology deferred to Session 10 |
| 8 | Web dashboard scaffold (`packages/web`, Next.js 16.5 + shadcn) | **Done 25 Dec 2026** — PR #23 (squash-merged); Next.js 16.5 + Clerk 7 + shadcn Base UI: dark SaaS landing with walkthrough video (`public/walkthrough.mp4` 31 s + poster), sign-in/up, protected `/dashboard` Overview fed by live `GET /billing/balance` + enriched `GET /sessions`, Clerk `<UserProfile />` settings, stub sessions/billing pages, dev-only `/preview`; API: balance endpoint, session summaries + pagination, `session_token` auth, friendly model/stream errors, callback port integer 1024–65535; **85 tests**, `lint:web` + web typecheck/build in CI; Dockerfile copies web manifest |
| 9 | Dashboard screens (Overview, Sessions, Credits/Billing, Settings) | Pending |
| 10 | Deploy web to Vercel, close CORS/Clerk/Polar loop | Pending |
| 11 | CD pipeline (GHCR image by SHA → Render deploy hook), Trivy, Dependabot | Pending |
| 12 | Observability (Sentry, uptime) + rate limit + runbook | Pending |
| 13 | Kubernetes basics locally (kind/WSL2 k3s) | Pending |
| 14 | AWS account setup + ECS Fargate lab (time-boxed, teardown same day) | Pending |
| 15 | Publish: README, demo video, retro, tag `v1.0.0`, resume bullets | Pending |

Done log:
- **7** — revision day: `qa/nightcli/session-07-interview-qa.md`; no code changes.
- **8** — PR #23 feat(web): dashboard scaffold + landing + walkthrough video; server additions (`GET /billing/balance`, enriched/paginated `GET /sessions`, accepts `session_token`, model-availability 400 + generic stream error, `/auth/callback` port validation); 85 tests; CI builds web with dummy build-time Clerk env.
- **3b** — `cd231c1` feat(models): added `@ai-sdk/google@3.0.156`, `@ai-sdk/groq@3.0.86`; models `gemini-3.5-flash-lite` (default), `gemini-3.6-flash`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`; real-key tests passed; tool calling verified.
- **6b** — latest PR: published `@nirajshaha/nightcli@0.1.0` to npm (staged-publish approval), clean `bin` + baked public defaults, user README/LICENSE; security audit: `bun audit fix` (hono 4.13.26, zod 4.6.6, react-router 7.18.5, undici 7.30.1, ws, fast-uri, cross-spawn, shell-quote), `.gitleaks.toml`, `docs/security.md`; live API + npm package verified.
