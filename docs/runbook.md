# NightCLI runbook

Plain-English guide for running, deploying, rolling back and fixing NightCLI in production. Keep secrets out of this file — they live only in local `.env`, Render env and Vercel env.

## 1. Service map

| Piece | Where | URL / location |
|---|---|---|
| API (Hono + Bun, Docker) | Render Free, Singapore, Web Service → Docker | **https://nightcli-api-niraj.onrender.com** |
| Web (Next.js 16.5) | Vercel Hobby, project `nightcli-web`, root `packages/web` | **https://nightcli-web.vercel.app** |
| Database | Neon Free Postgres `neondb` (us-east-1) | pooled `DATABASE_URL` (runtime), direct `DIRECT_URL` (migrations) |
| CLI | npm `@nirajshaha/nightcli@0.1.0` | `bunx @nirajshaha/nightcli` |
| Container image | GHCR (public), pushed by the Deploy workflow | `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest` |
| Auth | Clerk **development** instance (same app for CLI + web) | `ultimate-bobcat-4487.clerk.accounts.dev` |
| Payments | Polar **sandbox** only (1,000 test credits / $20 test charge) | `sandbox.polar.sh` |
| AI models | Free-tier Gemini + Groq keys only on Render | `gemini-3.5-flash-lite` (default) + 4 others |
| Errors | Sentry project `nightcli-api` (org `nightcli`) | https://nightcli.sentry.io (errors only, no PII) |
| Uptime | UptimeRobot, two HTTP monitors, 5-minute checks, email alerts | API `/healthz` monitor + web URL monitor |
| CI / CD | GitHub Actions (`.github/workflows/ci.yml`, `deploy.yml`) | repo `NirajShaha/night-cli` → Actions |
| Local workspace | `C:\Users\niraj\projects\nightcli` | `.env`, `packages/web/.env.local` (both gitignored) |

## 2. Quick health checks

```powershell
$api = "https://nightcli-api-niraj.onrender.com"
curl.exe -s "$api/version"        # {"commit":"<7-40 hex>","monitoring":{"sentry":true}}
curl.exe -s "$api/healthz"        # {"status":"ok"}                       (200, no deps)
curl.exe -s "$api/readyz"         # {"status":"ok","checks":{"database":"ok"}}  (200, cached 10 s)
curl.exe -s -o NUL -w "%{http_code}`n" "$api/sessions"   # 401
curl.exe -s -o NUL -w "%{http_code}`n" https://nightcli-web.vercel.app/   # 200
curl.exe -s -o NUL -w "%{http_code}`n" https://nightcli-web.vercel.app/preview  # 404
```

First API request after 15 idle minutes may take **30–60 s** (Render Free spins down). Retry once before treating it as an outage.

## 3. Deploying

**Normal flow (web + API):** create a branch → PR → wait for checks → squash merge.

1. **PR checks**
   - `CI` (`ci.yml`): gitleaks → `bun install --frozen-lockfile` → `bun audit --production --audit-level=high` → typecheck → 89 tests → web lint → build.
   - `Deploy → build-image`: build the server image, **Trivy** scan HIGH/CRITICAL fixed-only. On PRs it does **not** push and `deploy` is skipped.
2. **Merge to `main`**
   - **Vercel** auto-deploys `packages/web` (Git integration, ~40 s).
   - **GitHub Actions `Deploy`**: pushes `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest` → POSTs the Render deploy hook (`RENDER_DEPLOY_HOOK_URL` secret) → polls `GET /version` every 10 s (max 6 min) until `commit` equals the merge SHA and `/healthz` is 200 → smoke-tests `/healthz` 200, `/readyz` 200, `/sessions` 401, CORS preflight from `https://nightcli-web.vercel.app` 204.
   - Render **Auto-Deploy is off**; the hook is the only production trigger.
3. **Verify**: `GET /version` returns the merge SHA; Sentry release is that SHA.
4. **Manual API deploy**: GitHub → Actions → **Deploy** → *Run workflow* on `main` (or Render dashboard → Manual Deploy). Manual deploys still use the same hook + commit wait + smoke test.
5. **Manual web deploy**: Vercel dashboard → Deployments → ⋯ → Redeploy. Changing `NEXT_PUBLIC_*` env values needs a redeploy; `CLERK_SECRET_KEY` is read at runtime.
6. **Env changes**: Render env save triggers a deploy; Vercel env save needs a redeploy. Never put secrets in commits, PRs, issues or chat.
7. **Database migrations are manual** (Render does not run them): edit `packages/database/prisma/schema.prisma`, generate a migration in `packages/database` (`bun x prisma migrate dev --name <name>` against a dev DB), commit the migration, apply it to Neon **before** merging app code that needs it: `bun x prisma migrate deploy` (uses direct `DIRECT_URL`).

## 4. Rollback

| What | How |
|---|---|
| Web (Vercel) | Vercel → `nightcli-web` → Deployments → ⋯ → **Instant Rollback** to the previous deployment. |
| API (Render) | Render → `nightcli-api-niraj` → **Deploys** → pick last good deploy → **Rollback**. |
| Code (preferred for lasting fix) | `git revert <bad-merge-sha>` on a branch → PR → merge; CI/CD redeploys the previous code and `/version` shows the new commit. Never force-push `main`. |
| Container image | Previous `ghcr.io/nirajshaha/nightcli-server:sha-<short>` tags remain; use one to redeploy or for k8s/ECS. |
| Database | Neon keeps history: create a branch from before the bad change (or use point-in-time restore), verify on the branch, then point `DATABASE_URL` at the restored branch and redeploy. Do **not** hand-edit production tables without a branch/restore point. |
| Sentry noise after a bad deploy | Don't mute blindly — check `request_id` in Render logs first; roll back if it correlates with the deploy. |

## 5. Secrets: where they live and how to rotate

| Secret | Lives in | Rotate |
|---|---|---|
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` | Render env; `CLERK_SECRET_KEY` also in Vercel env (server-only); local `.env` / `packages/web/.env.local` | Clerk dashboard → API keys → rotate; update Render + Vercel + local; redeploy API (Render env save) and redeploy web for consistency. Publishable key is public. |
| `POLAR_ACCESS_TOKEN` | Render env, local `.env` | Polar dashboard (sandbox) → access token → revoke/create; update Render + local; the service restarts via env save. |
| `GEMINI_API_KEY`, `GROQ_API_KEY` (stored as `GROQ_GEMINI_KEY` locally) | Render env, local `.env` | Google AI Studio / Groq console → create new key → update Render + local → delete old key at the provider. |
| `DATABASE_URL` (pooled) + `DIRECT_URL` (direct) | Render env (pooled only), local `.env` | Neon dashboard → roles/password → reset role password; update Render + local. `DIRECT_URL` is never set on Render. |
| `RENDER_DEPLOY_HOOK_URL` | GitHub Actions secret only | Render → Settings → Deploy Hook → **Regenerate hook**; update the GitHub secret immediately (old URL stops working). |
| `SENTRY_DSN` | Render env, local `.env` (optional) | Sentry → Settings → Projects → `nightcli-api` → Client Keys (DSN) → rotate; update Render env. The DSN is a write-only ingest key — still keep it out of git/docs. |
| Web env vars (`NEXT_PUBLIC_*`) | Vercel project env, `packages/web/.env.local` | Update Vercel env → redeploy. Public by design (publishable key, URLs, redirect paths). |
| Local-only keys (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `JWT_SECRET`) | local `.env` only | Never added to Render/Vercel. |

**Rule of order:** create the new credential at the provider → update Render/Vercel env (or GitHub secret) → redeploy/restart → run the smoke checks → revoke the old credential. Never paste secrets into docs, issues, Sentry events or chat.

## 6. Logs & monitoring

- **Render logs** (API): Render → `nightcli-api-niraj` → Logs. One JSON object per request: `{ level, time, msg: "request", requestId, method, path, status, durationMs, userId? }`. Error events use `msg: "unhandled_error" | "chat_stream_failed" | "chat_usage_unavailable" | "credits_calculation_failed" | "polar_usage_ingest_failed" | "balance_fetch_failed" | "readiness_failed"`. Every response has `X-Request-Id` (echoed in CORS expose headers) — search logs by that id.
- **Sentry** (API errors): https://nightcli.sentry.io → project `nightcli-api`. Errors only (`tracesSampleRate: 0`, `sendDefaultPii: false`); release = deployed git SHA; tags include `request_id`, `area` (`chat_stream`, `chat_usage`, `credits_calculation`, `polar_usage_ingest`, `polar_balance`), `model` on chat events. Context never includes prompts, tokens or emails. `/version` → `monitoring.sentry` tells you whether the SDK is initialised on the running instance.
- **UptimeRobot**: two HTTP monitors every 5 min with email alerts — API `/healthz` and `https://nightcli-web.vercel.app`. On a "down" email: first check `curl /healthz` yourself (Render cold starts can cause one slow check), then Render logs / Sentry / recent deploys.
- **GitHub Actions**: Deploy summaries show pushed image tags + smoke results; failed `Deploy` step names say what broke (Trivy gate, hook, `/version` wait timeout, smoke test).
- **Vercel**: project → Deployments → build + runtime logs; `vitals`/Speed Insights and Web Analytics are not enabled (free-tier scope).
- **Neon**: dashboard → Monitoring (compute, connections); `/readyz` returns 503 and logs `readiness_failed` when the DB is unreachable.

## 7. Incident checklist

1. Confirm from outside: `curl -s https://nightcli-api-niraj.onrender.com/version` and web URL. Is it only one service, or both?
2. Check **UptimeRobot** emails/monitors, **Sentry** newest issues (filter by release), **GitHub Actions** recent Deploy runs, **Render deploys** logs.
3. If it started after a deploy: **roll back** (Render/Vercel rollback or `git revert` PR). `/version` must show the expected commit again.
4. If the database is failing (`/readyz` 503): check Neon status/metrics; restore a branch if data was damaged; update `DATABASE_URL` + redeploy.
5. If a secret leaked: rotate in the order in §5; check `gitleaks` on the repo and purge anything committed before making the repo public.
6. Write a short note in `docs/learning-log.md` (what broke, root cause, fix, follow-up) after the incident.

## 8. Known limits / accepted risks (free-tier demo)

- Render Free sleeps after 15 min idle (30–60 s cold start); in-memory rate limits + daily budgets reset on restart and are single-instance only.
- Credits gate race: concurrent chats can overspend slightly; CLI BUILD tools run without confirmation; `..` path guard is lexical (documented in `docs/security.md`).
- Clerk dev instance: 100-user cap, "Development mode" badge; Polar sandbox only (no real money).
- CLI npm `0.1.0` was published before the dependency upgrades — republish `0.1.1` before advertising it broadly.
- Sentry covers API errors only (no browser SDK); UptimeRobot checks every 5 min (free plan).
- Local Windows has `NODE_TLS_REJECT_UNAUTHORIZED=0` in user env — never set this on Render/Vercel.
- A synthetic Clerk test user (`nightcli.demo+clerk_test@example.com`) with sandbox sessions/credits exists in the dev instance for smoke tests; no credentials are stored in the repo.
