# NightCLI — resume bullets & talking points

Only claims that are true and verifiable in this repo or in production (25 Dec 2026). Pick 5–6 for a resume; keep the links handy.

## Resume bullets

1. **Built and shipped NightCLI**, an AI coding agent and web dashboard on a Bun/TypeScript monorepo (OpenTUI terminal app, Hono API, Next.js 16 App Router dashboard) with **93 automated tests**, strict typing, and a typed end-to-end RPC contract (`hc<AppType>`).
2. **Designed credit-based usage billing:** mapped token usage to per-model prices, stored per-reply `usage` + `credits` on each saved message, exposed `creditsUsed` per session, and integrated **Polar** (sandbox) checkout, customer portal and idempotent usage events (`chat-message:<messageId>`).
3. **Implemented OAuth + session auth end to end:** CLI login with **Clerk OAuth + PKCE** through a browser loopback relay, Clerk session tokens for the web dashboard, owner-scoped session queries, validated redirect ports (1024–65535), and cross-user access tests.
4. **Hardened a public AI endpoint against abuse and failures:** per-user and global rate limits and daily chat budgets with `Retry-After`, 1 MB body cap, input caps (100 messages / 200k chars), friendly unavailable-model 400s, generic stream errors with logged details, and structured JSON request logs with `X-Request-Id`.
5. **Built a five-screen Next.js dashboard** (Tailwind v4, shadcn Base UI, SWR, Clerk): overview stats, paginated sessions, transcript view with tool calls and per-reply cost/tokens, credits & billing actions, Clerk profile; responsive 375 px–1440 px, dark/light themes, skeleton/empty/error-retry states, and a 33-second walkthrough video recorded on production.
6. **Set up zero-cost production delivery and observability:** Docker image built/scanned in GitHub Actions (Trivy, gitleaks, production dependency audit, Dependabot), pushed to GHCR, deployed to Render via a green-CI deploy hook with `/version` commit verification and post-deploy smoke checks; Neon Postgres migrations via Prisma; Vercel Hobby web deploy; Sentry error reporting (release = git SHA) and UptimeRobot monitors; plus runbook, security review and two ADRs.

**One-line version:** Full-stack engineer who shipped a production AI coding agent (Bun/Hono/Next.js/Clerk/Polar), with CI/CD, container scanning, observability and 93 tests — all running on free-tier infrastructure.

## Interview talking points (30–60 s each)

- **End-to-end request:** CLI sends `POST /chat` with a Clerk OAuth token → middleware (request id, JSON log, security headers, 1 MB limit, CORS, auth, rate limits, daily budgets, credits check, zod validation) → load session, merge messages, `validateUIMessages` → `streamText` with tools → stream answer; `onFinish` awaits `result.totalUsage`, computes credits (`ceil(cost / $0.01)`, min 1), stores `usage` + `credits` on the assistant message and ingests a Polar usage event.
- **Why credits are stored server-side:** usage is only known when the stream finishes; the browser never sends credit values. Cost display comes from the stored per-message metadata (`GET /sessions/:id` / `creditsUsed` summary), so it is auditable and survives reloads.
- **Auth trust boundaries:** Clerk verifies every bearer token (OAuth for CLI, session token for web). `/auth/callback` is a dumb relay to `localhost:<port>` with an integer port range; the CLI checks the state nonce and completes the PKCE code exchange itself, storing the token owner-only. APIs are scoped by `userId`; cross-user reads return 404.
- **CORS:** it only restricts browser JavaScript; the real protection is bearer auth, ownership checks and rate limits. `CORS_ORIGIN` is an explicit allowlist on Render (Vercel origin). An unknown origin gets no `Access-Control-Allow-Origin`.
- **Deployment:** PR checks build/scan the image (no push); merges to `main` push `sha-<short>` + `latest` to GHCR, call a Render deploy hook, wait for `/version` to equal the workflow commit SHA (so an old instance still answering `/healthz` cannot produce a false green), then smoke-test health, readiness, 401 and CORS preflight. Render Auto-Deploy is off.
- **Security hardening:** Alpine runtime `apk upgrade` (fixed 13 HIGH CVEs caught by Trivy), non-root user, gitleaks + production audit gate, Dependabot, generic provider errors (details only in logs/Sentry), no PII in Sentry (`sendDefaultPii: false`).
- **What I'd improve next:** reservation-based credit checks to remove the concurrent-request race, CLI approval prompts for Build tools, republish CLI as `0.1.1` with current deps, move in-memory limits to Redis/Postgres when scaling past one instance, and add browser Sentry + automated production E2E (Playwright) to CI.

## Don't overclaim

- Kubernetes (kind/k3s) and AWS ECS labs were **deferred** — don't list them as done. Say "Docker image is ready for EKS/k3s; labs deferred."
- The **public demo** uses Clerk's development instance and Polar sandbox: no real users or payments. Say "production-style deployment on free tiers", not "serving real customers".
- Rate limits are **in-memory on one Render instance**, not distributed.
- The npm CLI is still **`@nirajshaha/nightcli@0.1.0`** (published before the December dependency upgrades); the server/container are patched, CLI republish (`0.1.1`) is pending.
- Sentry covers **server API errors only**; the web app relies on Vercel logs. Uptime checks run every 5 minutes, not real-time.
