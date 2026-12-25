# Deploying NightCLI

**Production API:** https://nightcli-api-niraj.onrender.com (Render Free plan, Singapore region).
**Production web:** https://nightcli-web.vercel.app (Vercel Hobby, `NirajShaha/night-cli` → root `packages/web`).
**Database:** Neon `neondb` (us-east-1), pooled URL for runtime, direct URL for migrations.

## How it is deployed

- **Render → Web Service → Docker** from `NirajShaha/night-cli`, branch `main`.
- **Root directory:** repo root (blank). **Dockerfile path:** `packages/server/Dockerfile`. **Docker context:** `.`
- **Health check path:** `/healthz`.
- **Instance type:** Free (512 MB RAM, sleeps after 15 min idle, wakes in ~30–60 s).
- **Deploy trigger:** Render **Auto-Deploy is off**. `main` is deployed only by the GitHub Actions **Deploy** workflow (`.github/workflows/deploy.yml`): green CI → server image built + scanned + pushed to GHCR → POST to the Render deploy hook → wait for the new commit SHA on `/version` → smoke tests. Manual run: Actions → **Deploy** → *Run workflow* (or Render dashboard → Manual Deploy).
- **Port:** Render sets `PORT` (10000). `src/env.ts` reads it; never set `PORT` manually on Render.
- **Build:** multi-stage image — `bun install --frozen-lockfile --ignore-scripts` (cached) → `prisma generate` → `bun build` one `dist/index.js` → non-root `app` user in a bun alpine runtime. No `node_modules`, no `.env` in the image.

## Environment variables on Render (names only — values live in the Render dashboard)

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** URL from local `.env` |
| `CLERK_SECRET_KEY` | Clerk secret key (`sk_test_…`) |
| `CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_test_…`) |
| `POLAR_ACCESS_TOKEN` | Polar sandbox access token |
| `POLAR_PRODUCT_ID` | Polar sandbox product id |
| `POLAR_CREDITS_METER_ID` | Polar sandbox credits meter id |
| `POLAR_SERVER` | `sandbox` |
| `GEMINI_API_KEY` | Google AI Studio key |
| `GROQ_API_KEY` | Groq key (local `.env` stores it as `GROQ_GEMINI_KEY`) |
| `CORS_ORIGIN` | `https://nightcli-web.vercel.app` (lets the browser dashboard call the API; add preview origins comma-separated if needed) |
| `SENTRY_DSN` | optional — Sentry ingest key for project `nightcli-api` (errors only; release = `RENDER_GIT_COMMIT`) |
| `SENTRY_ENVIRONMENT` | optional — defaults to `production` when `NODE_ENV=production` (Render) |

**Deliberately NOT set on Render:** `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` (local-only models), `DIRECT_URL` (migrations only), `PORT`, `CLERK_OAUTH_*` (CLI-only), `API_URL` (CLI-only). Never set `NODE_TLS_REJECT_UNAUTHORIZED`.

**CORS:** `CORS_ORIGIN` gates browser origins only. Preflight from the Vercel origin returns `204` with `Access-Control-Allow-Origin: https://nightcli-web.vercel.app`, `Access-Control-Allow-Headers: Content-Type,Authorization,X-Request-Id`, `Access-Control-Allow-Methods: GET,POST,OPTIONS`. An unknown origin gets no `Access-Control-Allow-Origin`. CORS is not a security boundary — auth, ownership checks and rate limits protect the API. Local dev uses `CORS_ORIGIN=http://localhost:3001` in the root `.env`; web env vars live in `packages/web/.env.local` (see `packages/web/.env.example` and its README).

`render.yaml` is not used; the service was created in the dashboard once. Recreating it means repeating the settings above.

## Smoke tests

```powershell
$base = "https://nightcli-api-niraj.onrender.com"

curl.exe -s -w "`nHTTP %{http_code}`n" "$base/healthz"
# 200 {"status":"ok"}

curl.exe -s -w "`nHTTP %{http_code}`n" "$base/readyz"
# 200 {"status":"ok","checks":{"database":"ok"}}   (first call after idle ~30–60 s)

curl.exe -s -w "`nHTTP %{http_code}`n" "$base/sessions"
# 401 {"error":"Unauthorized. Run /login to continue."}

curl.exe -s -w "`nHTTP %{http_code}`n" "$base/billing/success"
# 200 HTML "Payment complete · NightCLI" page with a "Back to NightCLI dashboard" link
# (plain text confirmation when CORS_ORIGIN is unset)

# CORS preflight from the Vercel origin (must be 204 with access-control-allow-origin)
curl.exe -s -i -X OPTIONS "$base/billing/balance" `
  -H "Origin: https://nightcli-web.vercel.app" `
  -H "Access-Control-Request-Method: GET" `
  -H "Access-Control-Request-Headers: authorization"
```

`/auth/callback?code=x&state=<base64url {"port":4567,"nonce":"x"}>` → `302` to `http://localhost:4567/callback?...`; missing/invalid params → `400`.

`GET /version` → `{ "commit": "<RENDER_GIT_COMMIT>", "monitoring": { "sentry": true } }` (commit is `null` when the variable is missing/invalid; `sentry` shows whether the Sentry SDK is initialised with a DSN). Render injects `RENDER_GIT_COMMIT` for Git-backed services; the Deploy workflow polls this endpoint to confirm the new commit is actually live before smoke-testing.

## Observability (Session 12)

| What | Where | Notes |
|---|---|---|
| Error tracking (API) | Sentry org `nightcli`, project **`nightcli-api`** — https://nightcli.sentry.io | `@sentry/bun@11.29.0`; enabled only when `SENTRY_DSN` is set; `release` = `RENDER_GIT_COMMIT` (Render) or `SENTRY_RELEASE`; `environment` = `production`/`development` or `SENTRY_ENVIRONMENT`; `tracesSampleRate: 0`, `sendDefaultPii: false` (errors only). Captured: unhandled route errors, `chat_stream_failed` (provider failures), `chat_usage_unavailable`, `credits_calculation_failed`, `polar_usage_ingest_failed`, `balance_fetch_failed`. Context = `request_id`, `user_id`, `area`, `model`, `sessionId` — never prompts, tokens or emails. |
| Uptime monitoring | UptimeRobot (free plan, 5-minute HTTP checks, email alerts) | Monitors: `https://nightcli-api-niraj.onrender.com/healthz` and `https://nightcli-web.vercel.app`. Render Free sleeps after 15 min idle, so one slow check can happen on wake-up — verify manually before reacting. |
| Structured logs | Render → `nightcli-api-niraj` → Logs | One JSON line per request with `requestId`, `method`, `path`, `status`, `durationMs` (+ `X-Request-Id` response header). |
| Runbook | [`docs/runbook.md`](runbook.md) | Deploy, rollback, secret rotation, Neon restore, incident checklist, known limits. |

Sentry browser SDK is intentionally skipped (plan's "server only is enough"); web build/runtime errors surface in Vercel logs. Verified 25 Dec 2026: Sentry DSN event received (`BUN-1`, local verification) and production `/version` reports `monitoring.sentry: true` after the Sentry deploy.

## CD pipeline — GitHub Actions → GHCR → Render (Session 11)

`.github/workflows/deploy.yml` triggers on **push to `main`**, **pull requests**, and **workflow_dispatch**:

| Job | When | What it does |
|---|---|---|
| `build-image` | every trigger | Builds `packages/server/Dockerfile` into the runner with Buildx (no push on PRs, GHA layer cache), then **Trivy** scans the generated `nightcli-api:ci` image (`CRITICAL,HIGH`, fixed only, `ignore-unfixed: true`) and fails on findings. On `main`/dispatch it logs in to GHCR with `GITHUB_TOKEN` and pushes **`ghcr.io/nirajshaha/nightcli-server:sha-<short>`** and **`:latest`** (public package). |
| `deploy` | push to `main` or dispatch on `main` | POSTs to the Render deploy hook (`RENDER_DEPLOY_HOOK_URL` repository secret, never echoed), waits until `GET /version` reports **this workflow's full commit SHA** and `/healthz` is 200 (polls every 10 s, up to 6 min), then smoke-tests `/healthz` 200, `/readyz` 200, `/sessions` 401 and the Vercel-origin CORS preflight 204. Job summary lists the image tags and smoke results. |

- **Wait-on-commit, not just health:** right after the hook, the old Render instance can still answer `/healthz` 200. Polling `/version` for the exact SHA avoids a false green while the new build is still starting.
- **Render side:** create the hook under service → Settings → Deploy Hook, store it as the `RENDER_DEPLOY_HOOK_URL` GitHub secret, and turn **Auto-Deploy off** so the hook is the only production trigger (confirmed in Render → Deploys: latest deploy shows `TRIGGER: Deploy Hook`).
- **Image:** `GET /version`, `apk upgrade --no-cache` in the runtime stage (fixed 13 HIGH Alpine CVEs from `busybox`, `libcrypto3`/`libssl3`; Trivy now exits 0), runs as non-root `app`, ~264 MB. `docker pull ghcr.io/nirajshaha/nightcli-server:latest` works anonymously.
- **Other CI gates (`ci.yml`):** `gitleaks/gitleaks-action@v3` with `.gitleaks.toml` (full history checkout, no PR comments/artifacts), `bun audit --production --audit-level=high` (passes with the 1 known low production advisory; dev-only Prisma highs are excluded from the production gate and tracked by Dependabot).
- **Dependabot (`.github/dependabot.yml`):** weekly updates for `bun` (root, minor/patch grouped; majors separate), `github-actions` (minor/patch grouped), and `docker` (`/packages/server`).
- **Verified 25 Dec 2026:** PR #30 ran CI + the PR image build/Trivy (no push, deploy skipped); merge `b8028b1` ran CI + Deploy green — `build-image` pushed `sha-b8028b1` + `latest`; `deploy` triggered Render (Deploy Hook, 33.3 s), saw `/version` = `b8028b1…`, and passed the smoke tests. Repeated on the docs PR that added this section.

## Web dashboard on Vercel (Session 10)

| Setting | Value |
|---|---|
| Project | `nightcli-web` → **https://nightcli-web.vercel.app** (Hobby — personal, non-commercial) |
| Git | `NirajShaha/night-cli`, production branch `main` (auto-deploys every merge via Vercel's Git integration) |
| Root Directory | `packages/web` (keep *Include source files outside the Root Directory* enabled so workspace types resolve) |
| Framework | Next.js (auto) |
| Install / build | `packages/web/vercel.json`: `cd ../.. && DATABASE_URL=postgresql://vercel:vercel@localhost:5432/vercel bunx bun@1.5.0 install --frozen-lockfile` then `bun run build` |

**Why `bunx bun@1.5.0`:** Vercel's build container bundles Bun **1.3.14**, while the repo lockfile is generated by Bun **1.5.0**. `bun install --frozen-lockfile` with the older Bun fails with `error: lockfile had changes, but lockfile is frozen`. Running the pinned Bun from npm (same version as local dev and CI) fixes it. The dummy `DATABASE_URL` is only read by the server workspace's `postinstall` (`prisma generate`); nothing connects to it.

### Environment variables on Vercel (Production + Preview)

| Key | Notes |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | same Clerk dev instance as the CLI (`pk_test_…`, public) |
| `CLERK_SECRET_KEY` | server-only (`sk_test_…`), needed by `auth()` / `auth.protect()`; never prefix with `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_API_URL` | `https://nightcli-api-niraj.onrender.com` |
| `NEXT_PUBLIC_APP_URL` | `https://nightcli-web.vercel.app` (used for `metadataBase` / Open Graph) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/dashboard` |

`NEXT_PUBLIC_*` values are inlined at build time — changing one requires a redeploy. `CLERK_SECRET_KEY` is runtime-only.

### Clerk / Polar on the live domain

- **Clerk:** same development instance as the CLI. No extra Clerk dashboard setting was needed for `nightcli-web.vercel.app` — `/sign-up`, `/sign-in`, `/dashboard` and `<UserProfile />` work on the Vercel domain. (The dev instance shows "Development mode" and has a 100-user cap; a production instance would add the domain under Clerk → Domains.)
- **Polar sandbox:** checkout opens `sandbox.polar.sh` for the product "1000 credits / $20" (test money, test card `4242 4242 4242 4242`). Success and portal return to `https://nightcli-api-niraj.onrender.com/billing/success`, which now shows a "Payment complete" page with a **Back to NightCLI dashboard** link (plain text if `CORS_ORIGIN` is unset). Polar adds the credits to the meter automatically.
- **Checkout rate limit:** `POST /billing/checkout` allows 3 attempts/hour/user (in-memory). Testing/smoke scripts can exhaust it; the limit resets after the sliding hour or on a Render restart.

### Production smoke journey (verified 25 Dec 2026)

1. Sign up on https://nightcli-web.vercel.app/sign-up (Clerk + Cloudflare Turnstile) → lands on `/dashboard` with 0 credits / empty states.
2. `POST /billing/checkout` → pay the $20 sandbox pack with `4242 4242 4242 4242` → redirected to `/billing/success` → **1,000 credits** on the dashboard.
3. `POST /sessions` + `POST /chat` (Gemini 3.5 Flash-Lite, session token) → reply saved with `usage` + `credits: 1` → balance **999**; Sessions list shows the session with `creditsUsed: 1`; transcript shows model, mode, credits, duration and tokens.
4. More chats → Overview/Sessions/Transcript/Billing all show real data; zero console errors.
5. Polar billing portal URL opens (`200`); unauthenticated `/dashboard` → `307 /sign-in?redirect_url=…`; `/preview` → `404`.

A synthetic Clerk test user (`nightcli.demo+clerk_test@example.com`, fixed dev OTP `424242`) holds 996 sandbox credits and 4 smoke-test sessions; its checkout email was a throwaway address because Polar rejects `example.com` emails. No credentials belong in this repo.

Screenshots (production): [`docs/screenshots/`](screenshots/) — `landing.png`, `dashboard.png`, `sessions.png`, `session-transcript.png`, `billing.png`, `settings.png`, `polar-checkout.png`, `mobile-dashboard.png`, `mobile-sessions.png`, `mobile-transcript.png`.

## Clerk (login for CLI users)

Clerk Dashboard → **Configure → OAuth Applications → CLI app → Redirect URIs** must include both:

- `http://localhost:3000/auth/callback` (local development)
- `https://nightcli-api-niraj.onrender.com/auth/callback` (production)

The OAuth client ID + Frontend API domain are public values; the CLI will carry them as defaults from Session 6b.

## Test the CLI against production

```powershell
cd C:\Users\niraj\projects\nightcli
$env:API_URL = "https://nightcli-api-niraj.onrender.com"
bun run dev:cli
```

Inside the CLI: `/login` (browser → Clerk → back to the CLI) → `/upgrade` if no credits (Polar **sandbox** checkout; test card `4242 4242 4242 4242`, any future date, any CVC) → `/models` (pick `gemini-3.5-flash-lite` default or a Groq model) → `/new` → chat.

## Database migrations

Render does **not** run migrations; `index.js` has no Prisma CLI. Before deploying schema changes:

```powershell
cd C:\Users\niraj\projects\nightcli\packages\database
bun x prisma migrate deploy   # uses DIRECT_URL (Neon direct) from local .env
```

Neon already has `20261224112713_init` recorded in `_prisma_migrations` (baselined), so a fresh deploy is a no-op until a new migration exists.

## Troubleshooting / rollback

| Symptom | What to check |
|---|---|
| First request slow | Free instance woke from sleep (~30–60 s); later requests are fast. |
| `/readyz` 503 | Neon unreachable or `DATABASE_URL` wrong/missing in Render env. |
| `Invalid environment variables` in logs | A required key is missing/typo in Render env (startup fails fast). |
| Login redirects fail | Redirect URI missing in Clerk, or `API_URL` override not set for the CLI. |
| Bad deploy | Render dashboard → service → **Deploys** → pick last good deploy → **Rollback** (or revert the commit on `main` and let the Deploy workflow run again). Vercel: Deployments → ⋯ → **Instant Rollback**. |
| Deploy workflow: `RENDER_DEPLOY_HOOK_URL repository secret is not set` | Add the Render deploy hook URL as an Actions secret on the repo (Settings → Secrets and variables → Actions). |
| Deploy workflow: `Render did not serve commit … within 6 minutes` | Render build/deploy failed or is stuck: check Render → Deploys logs. `/version` still reports the old SHA until the new instance is live. If Render Auto-Deploy was left on, turn it off to avoid duplicate deploys. |
| Trivy gate fails on `build-image` | New HIGH/CRITICAL fixable CVE in the base image or a package: bump the base image / dependencies or add `apk upgrade` (already in the runtime stage). |
| GHCR push `403` / `denied` | Workflow needs `packages: write` (set on the `build-image` job) and the package must be linked to the repo. Public packages can be pulled anonymously. |
| Dependabot PR is huge | `bun` and `github-actions` groups include only minor/patch; major bumps open separately. |
| Sentry issue missing / `/version` shows `monitoring.sentry: false` | `SENTRY_DSN` missing or wrong in Render env, or the env change hasn't deployed yet; save env + redeploy, check Render logs for startup errors. |
| UptimeRobot says down but manual curl works | Render Free cold start (30–60 s) or a single-region blip; check `/version`, Render logs, Sentry; confirm with a second manual check. |
| Vercel build fails: `lockfile had changes, but lockfile is frozen` | Vercel container Bun is older than the lockfile — keep `bunx bun@1.5.0 install --frozen-lockfile` in `packages/web/vercel.json`. |
| Vercel build fails: module not found `@nightcli/server` / `@nightcli/database` | Root Directory is `packages/web` but files outside the root are excluded — enable *Include source files outside of the Root Directory in the Build Step* in Vercel project settings. |
| Dashboard shows "Failed to fetch" | `CORS_ORIGIN` on Render missing/wrong origin (check the preflight curl above), or `NEXT_PUBLIC_API_URL` wrong in Vercel (rebuild after changing `NEXT_PUBLIC_*`). |
| Dashboard shows `Unauthorized. Run /login to continue.` | Clerk session token rejected/expired — sign out and in again; confirm `CLERK_SECRET_KEY` on Vercel belongs to the same Clerk instance as `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. |
| Sign-up stuck on "Verify you are human" | Clerk bot protection (Turnstile) — use a normal browser; automated/headless browsers may not pass. |
| Polar checkout rejects email | Polar requires a deliverable email domain (`example.com` is rejected). |
| Checkout returns `429` | 3 checkout attempts/hour/user; wait for the sliding window or restart the Render service. |
| Leaked key | Rotate at the provider first, update Render env (service restarts), update local `.env`. |

Logs: Render dashboard → service → **Logs** — request lines are JSON (`requestId`, `method`, `path`, `status`, `durationMs`); Render's own health probes show as `GET /healthz`. Startup prints `Started server: http://localhost:10000` plus Bun/Clerk notices before the JSON request logs.
