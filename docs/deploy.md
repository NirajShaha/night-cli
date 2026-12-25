# Deploying the NightCLI API

**Production API:** https://nightcli-api-niraj.onrender.com (Render Free plan, Singapore region).
**Database:** Neon `neondb` (us-east-1), pooled URL for runtime, direct URL for migrations.

## How it is deployed

- **Render → Web Service → Docker** from `NirajShaha/night-cli`, branch `main`.
- **Root directory:** repo root (blank). **Dockerfile path:** `packages/server/Dockerfile`. **Docker context:** `.`
- **Health check path:** `/healthz`.
- **Instance type:** Free (512 MB RAM, sleeps after 15 min idle, wakes in ~30–60 s).
- **Auto-deploy:** on every push to `main` (for now — Session 11 replaces this with CI-gated deploy of a GHCR image by git SHA).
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

**Deliberately NOT set on Render:** `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` (local-only models), `DIRECT_URL` (migrations only), `PORT`, `CLERK_OAUTH_*` (CLI-only), `API_URL` (CLI-only). Never set `NODE_TLS_REJECT_UNAUTHORIZED`.

**Session 10 (web dashboard on Vercel):** add `CORS_ORIGIN=https://<vercel-domain>` here (comma-separated if multiple origins, e.g. a preview URL) so the browser dashboard may call the API. Until then `CORS_ORIGIN` is unset on Render and only the CLI (no browser CORS) can call it. Local dev uses `CORS_ORIGIN=http://localhost:3001` in the root `.env`; web env vars live in `packages/web/.env.local` (see `packages/web/.env.example` and its README).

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
# 200 Done. You can close this tab and return to Nightcli.
```

`/auth/callback?code=x&state=<base64url {"port":4567,"nonce":"x"}>` → `302` to `http://localhost:4567/callback?...`; missing/invalid params → `400`.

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
| Bad deploy | Render dashboard → service → **Deploys** → pick last good deploy → **Rollback** (or revert the commit on `main`). |
| Leaked key | Rotate at the provider first, update Render env (service restarts), update local `.env`. |

Logs: Render dashboard → service → **Logs** — request lines are JSON (`requestId`, `method`, `path`, `status`, `durationMs`); Render's own health probes show as `GET /healthz`. Startup prints `Started server: http://localhost:10000` plus Bun/Clerk notices before the JSON request logs.
