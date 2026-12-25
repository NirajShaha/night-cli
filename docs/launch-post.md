# LinkedIn launch post — draft

> Draft for Niraj to review/edit before posting. Keep claims to what is verifiably live.

---

I just shipped **NightCLI** — an AI coding agent for the terminal with a full web dashboard — and it's live on free-tier infrastructure.

**What it does**
- `bunx @nirajshaha/nightcli` opens an OpenTUI terminal chat: sign in with Clerk through your browser, switch between Plan (read-only) and Build (reads/edits/runs commands) modes, and keep every session saved.
- A Next.js 16 dashboard shows your credits, sessions, full transcripts (with tool calls, per-reply credit cost, duration and tokens), billing and profile.
- Replies stream from Gemini and Groq models through the Vercel AI SDK; usage is metered into credits and settled through Polar (sandbox only — test card, no real charges).

**How it's built**
- Bun + TypeScript monorepo: Hono API, OpenTUI CLI, Next.js 16.5 web app, Prisma 7 + Neon Postgres, Clerk auth, Polar credits.
- 93 automated tests; CI runs gitleaks, a production dependency audit, typecheck, tests, web lint and build.
- CD builds and Trivy-scans the Docker image, pushes it to GHCR by commit SHA, triggers Render through a deploy hook, then waits until `/version` reports the new commit and smoke-tests health, readiness, auth and CORS.
- Sentry for API errors (release = commit SHA, no PII) and UptimeRobot monitors for API + web, plus a written runbook for deploys, rollbacks, secret rotation and Neon restores.

**Try it**
- Web: https://nightcli-web.vercel.app
- CLI: `bunx @nirajshaha/nightcli` (needs Bun 1.5+)
- Source: https://github.com/NirajShaha/night-cli

Things I'm honest about: the public demo uses Clerk's development instance and Polar's sandbox, Render's free instance sleeps after 15 minutes idle, rate limits are in-memory on one instance, and I deferred the Kubernetes/AWS labs to keep the close-out focused. CLI `0.1.1` (fresh dependency build) is next.

Feedback welcome — especially on the dashboard UX and the credits model.

#buildinpublic #Bun #TypeScript #NextJS #AI #DevTools

---

**Shorter version (optional):**

Shipped NightCLI — an AI coding agent for your terminal + a web dashboard for sessions, credits and billing. Live at https://nightcli-web.vercel.app (source: https://github.com/NirajShaha/night-cli). Bun/Hono/Next.js 16, Clerk, Polar sandbox, Gemini/Groq via AI SDK, 93 tests, GitHub Actions → GHCR → Render with Trivy + gitleaks + audit gates, Sentry + UptimeRobot. Built as a zero-cost production-grade portfolio project; feedback welcome.
