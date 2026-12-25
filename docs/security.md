# Security review — NightCLI (24 Dec 2026)

Scope: published CLI package `@nirajshaha/nightcli@0.1.0`, live API at <https://nightcli-api-niraj.onrender.com>, repo history, dependencies.

## TL;DR

- **No secrets exposed.** Package contents, git history and API checks are clean.
- **Dependencies:** `bun audit` found 82 advisories (2 critical, 29 high) — 71 fixed with in-range upgrades. One **low** production advisory remains (pinned by the AI SDK); the rest are dev-only Prisma CLI tooling.
- **Resource-abuse protections added 24 Dec 2026:** per-user rate limits (chat 20/min, session-create 20/min, checkout 3/hour, portal 10/min, balance 60/min), per-user daily chat cap (100) + global daily chat cap (300), input caps (title ≤ 200 chars, chat ≤ 100 messages and ≤ 200,000 chars of JSON), and a 10 s cache on `/readyz`. Limits are **in-memory** (single Render instance; reset on restart) — see §5. There are **no paid AI keys on Render**, so bill exposure is ₹0.
- **Supply chain (25 Dec 2026, Session 11):** CI gates secrets (gitleaks) and production dependencies (`bun audit --production --audit-level=high`); the Deploy workflow scans the built image with Trivy (HIGH/CRITICAL, fixed-only) before pushing `ghcr.io/nirajshaha/nightcli-server:sha-<short>` + `:latest` and triggering Render via deploy hook (Render auto-deploy off); Dependabot covers bun, Actions and Docker weekly. Runtime image runs `apk upgrade` and as non-root `app`.
- **Error reporting (25 Dec 2026, Session 12):** server-side Sentry (`@sentry/bun`) is enabled only when `SENTRY_DSN` is set in Render env; errors only (`tracesSampleRate: 0`) with `sendDefaultPii: false`; release = deployed git SHA (`RENDER_GIT_COMMIT`). Captured context is limited to `request_id`, user id, `area`/`model` tags and session/message ids — never prompts, message text, tokens or emails. The DSN is a write-only ingest key kept out of git/docs. `/version` exposes the commit SHA and a boolean `monitoring.sentry` (no secrets). UptimeRobot pings the public `/healthz` and web URL every 5 min.
- **Web dashboard support added 25 Dec 2026:** auth now accepts both CLI OAuth tokens and web Clerk session tokens; `GET /billing/balance` and paginated session summaries back the dashboard; unavailable models return a friendly `400` before any provider call; stream errors return a generic message (details only in logs); `/auth/callback` only relays to an integer port in 1024–65535. **85 tests.**

## 1. Secrets & published package

| Check | Result |
|---|---|
| gitleaks (full history, `.gitleaks.toml`) | 36 commits — **no leaks**. Only hit was a false positive on `clerkOAuthClientId` in `public-config.ts` (allowlisted: an OAuth client ID is public, sent in the login URL). |
| `.env` committed? | Never (gitignored). Server secrets live only in local `.env` and Render env vars; web secrets only in `packages/web/.env.local` and Vercel env vars (server-only `CLERK_SECRET_KEY`). Public bundles expose only the Clerk publishable key, API URL and app URL. |
| Published tarball (`nightcli-0.1.0.tgz`, 16 files, 0.95 MB) | Scanned for OpenAI/Anthropic/Gemini/Groq/Polar/Clerk secrets, private keys, DB URLs, npm/GitHub tokens → **none**. Only public defaults: API URL, Clerk Frontend API host, OAuth client ID. |
| Package lifecycle scripts | None (`dev`, `build` only). No `postinstall` etc. |
| Runtime dependencies | `react-router` + optional native `@opentui/core-<platform>` packages; everything else bundled. |
| CLI token storage | `~/.nightcli/auth.json`; POSIX mode `0600`; Windows ACL = `SYSTEM`, `Administrators`, owner only. |

## 2. API authentication & data isolation

- Every protected route (`/sessions/*`, `/chat/*`, `/billing/checkout`, `/billing/portal`, `/billing/balance`) runs `requireAuth`: Clerk tokens validated per request — OAuth access token (CLI, PKCE login) or session token (web dashboard via `useAuth().getToken()`) are accepted, nothing else. Missing/invalid/expired → `401 {"error":"Unauthorized. Run /login to continue."}`.
- `POST /chat` rejects a model whose provider key is absent on this server (`isChatModelConfigured`) with a friendly `400` before any session, credits or provider work. Stream failures send one generic message to the client; the provider error is logged server-side (`chat_stream_failed`) only.
- Session queries are always scoped by `userId` (`findMany where userId`, `findUnique where { id, userId }`, chat loads the session with `{ id, userId }`). Tests prove another user's session returns 404.
- No SQL string concatenation; Prisma query builders only. `/readyz` runs a constant `SELECT 1`.
- Unknown errors → generic `500 {"error":"Internal server error"}`; details only in JSON logs (no tokens logged).

Live probes (24 Dec 2026):

| Probe | Result |
|---|---|
| `GET /sessions` no token / bad token | 401 |
| `POST /sessions`, `POST /chat`, `POST /billing/checkout`, `POST /billing/portal` no token | 401 |
| `GET /nope` | 404 |
| `POST /sessions` with 1.1 MB body | 413 before auth |
| `OPTIONS /sessions` from evil origin | 401, no CORS headers |
| `GET /healthz` with `Origin: https://evil.example` | no `access-control-*` headers |
| `/auth/callback` invalid/missing state | 400 |

## 3. Transport & HTTP hardening

- HTTPS only (Render). `secureHeaders()` adds HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, referrer/COOP/CORP policies.
- **CORS disabled by default**; only explicit `CORS_ORIGIN` allowlist enables it (not set on Render).
- 1 MB request body limit; zod validation on bodies; env validated at boot (fails fast).
- `X-Request-Id` echoed only if it matches `^[A-Za-z0-9._:-]{8,128}$`, else replaced with a UUID (prevents log/header injection).
- `/auth/callback` only ever redirects to `http://localhost:<port>/callback`; `port` from the base64 state must be an integer in **1024–65535** (validated + tested 25 Dec 2026). It is a relay, not an open redirect to external hosts.

## 4. Dependency audit (`bun audit`, 24 Dec 2026)

**Before:** 82 advisories (2 critical, 29 high, 42 moderate, 9 low). Production-only view: 54 (13 high, 34 moderate, 7 low).

**Fixed with `bun audit fix` (71 removed, within existing ranges):**

| Package | Old → New | Notes |
|---|---|---|
| `hono` | 4.12.23 → **4.13.26** | high: CORS wildcard credential reflection |
| `zod` | 4.4.3 → **4.6.6** | high: memory exhaustion on oversized constrained collections |
| `react-router` | 7.15.1 → **7.18.5** | multiple high: ReDoS / prototype pollution / DoS (SSR-focused) |
| `undici` | 7.29.0 → **7.30.1** | high: TLS validation bypass / DoS / cross-origin cache issues |
| `ws` | 7.5.11 → **7.5.14**, 8.21.0 → **8.23.0** | high: DoS via pong buffering |
| `fast-uri` | 3.1.2 → **3.1.9** | high: SSRF / host confusion (dev via Prisma tooling) |
| `cross-spawn` | 7.0.6 → **7.1.1** | critical (Windows command injection) — dev tooling |
| `shell-quote` | 1.8.4 → **1.11.0** | critical (quote injection) — dev tooling |

**Remaining:** production **1 low** (`@ai-sdk/provider-utils` < 4.0.33, pinned by `ai@6.0.193`/providers — upgrade when AI SDK allows). Non-production: 10 in Prisma CLI tooling (`mysql2`, `effect`, `deepmerge-ts`, `valibot`, `@hono/node-server`) — dev only, revisit with Prisma updates.

After the upgrade: `bun run typecheck`, **57 tests**, `bun run build` all pass.

> Note: the published npm CLI `0.1.0` was built before this lockfile upgrade (it still bundles the old `zod`/`react-router`). Republish as `0.1.1` when convenient; the server gets the fixes on the next Render deploy.

## 5. Resource-abuse threat model — "can someone use our resources?"

**No paid keys on Render** (OpenAI/Anthropic keys are local-only). What an attacker can still consume, and what now bounds it:

| Resource | How | Bounded by now |
|---|---|---|
| Gemini + Groq free-tier quota (server keys) | Sign up (open Clerk dev instance), `/upgrade` with sandbox test card `4242…` → 1000 fake credits → chat | **Chat: 20/min per user, 100/day per user, 300/day globally**; provider free-tier RPM/RPD |
| Polar sandbox API noise | Spamming `/billing/checkout` / `/billing/portal` | **Checkout: 3/hour per user; portal: 10/min per user** |
| Neon compute (100 CU-hours/month free) | Many `/sessions`, `/chat`, `/readyz` calls | **`POST /sessions`: 20/min per user; `/readyz` result cached 10 s** |
| Render free instance (750 h/month) | Requests keep it awake | Free instance CPU/RAM; sleeps when idle; auth required for API work |
| Polar sandbox org | Unlimited test checkouts | Sandbox only — no real money; checkout rate-limited |
| Clerk dev instance | Open signups | 100-user cap |

**Implemented (24 Dec 2026) — `src/lib/rate-limit.ts`, `src/middleware/rate-limit.ts`, `src/lib/readiness.ts`:**

| Endpoint | Limit | Over-limit response |
|---|---|---|
| `POST /chat` | 20/min per user · 100/day per user · 300/day globally (UTC day) | `429` + `Retry-After` (seconds) |
| `POST /sessions` | 20/min per user | `429` + `Retry-After` |
| `POST /billing/checkout` | 3/hour per user | `429` + `Retry-After` |
| `POST /billing/portal` | 10/min per user | `429` + `Retry-After` |
| `GET /billing/balance` | 60/min per user (each call queries Polar) | `429` + `Retry-After` |
| `GET /sessions` | `limit` 1–100 (default 50), `offset` 0–10000; summaries only (no message content), each includes `creditsUsed` | `400` |
| `POST /sessions` title | 1–200 chars after trim | `400` |
| `POST /chat` payload | ≤ 100 messages and ≤ 200,000 chars of JSON | `400` |
| `GET /readyz` | result cached 10 s (1 DB query per 10 s max) | — |

Tests: `rate-limit.test.ts`, `readiness.test.ts`, and route-level tests in `app.test.ts` (429 + `Retry-After`, per-user/global caps, title/message caps, cached readiness, balance, model availability, callback relay, per-reply usage/credit persistence, credits float rounding) — **88 tests total**.

**Remaining notes / limitations:**

1. **In-memory, single instance.** Counters reset on restart and are not shared across instances. Fine for one free Render instance; move to Redis/Postgres if you scale horizontally or need persistent budgets.
2. **Credits gate race** — `requireCreditsBalance` only checks balance > 0 at start; concurrent requests can overspend. Rate limits reduce this; a proper fix reserves credits before streaming.
3. **Order matters:** `/chat` rate limits run **before** the credits check and body validation, so invalid or `402` attempts still consume the caller's minute/day quota. This is intentional (anti-abuse) and documented here.
4. **CLI-side risk (for the user running it, not the server):** in **BUILD** mode, model tool calls execute automatically (`onToolCall` → `executeLocalTool`) with **no confirmation prompt**. `bash` runs `bash -c` with the user's permissions inside the project folder (no sandbox); file tools block `..` paths lexically, but symlinks or bash can escape. Recommendation: run the CLI in a project folder you trust or use Plan mode; an approval prompt for `bash`/write tools is a good future improvement (README warns about this).
5. **CI security gates (done 25 Dec 2026, Session 11):** `ci.yml` runs **gitleaks** (`gitleaks-action@v3`, full history, `.gitleaks.toml`, no PR comments/artifacts) and `bun audit --production --audit-level=high`; `deploy.yml` runs **Trivy** (`HIGH`/`CRITICAL`, fixed-only) on the built server image before pushing to GHCR and triggering Render. The runtime image also runs `apk upgrade --no-cache` (cleared 13 HIGH Alpine base CVEs; Trivy now exits 0). **Dependabot** (weekly) watches `bun`, GitHub Actions and Docker base images. Still open: 1 low production advisory (`@ai-sdk/provider-utils` via `ai@6`) and 4 high + other dev-only advisories in Prisma CLI tooling — not shipped in the runtime image; Dependabot tracks updates. Session 12 adds Sentry + uptime + runbook.
6. The published CLI `0.1.0` was built before the dependency upgrade (bundles old `zod`/`react-router`); the server is patched. Republish as `0.1.1` when convenient.
7. **Dashboard specifics (25 Dec 2026):** the browser sends a Clerk **session token**; `CORS_ORIGIN` on Render is set to `https://nightcli-web.vercel.app` (verified: preflight `OPTIONS /billing/balance` from that origin → `204` with the allowlist headers, unknown origin → no `Access-Control-Allow-Origin`). `GET /sessions` and `GET /billing/balance` are not rate-limited globally beyond per-user limits; they return metadata only (session summaries without message text). `GET /sessions/:id` returns the caller's own messages (owner-scoped as before). Per-reply `usage` and `credits` are computed **server-side** from provider usage and saved in the assistant message metadata — the browser never sends or chooses credit values. Session 9 (25 Dec 2026): dashboard screens built. Session 10 (25 Dec 2026): live on Vercel — the 8 Vercel env vars include the server-only `CLERK_SECRET_KEY` (never `NEXT_PUBLIC_`), and the public bundle exposes only the publishable key, API URL and app URL. The Vercel install command carries a **dummy** `DATABASE_URL` for `prisma generate` (no real DB credentials on Vercel). Production checks: `/preview` 404, unauthenticated `/dashboard*` 307 → `/sign-in`, `/billing/success` is noindex, billing portal returns a Polar sandbox URL.

## 6. Rotation / incident checklist

- Leaked server env var → rotate at the provider (Clerk / Polar / Google AI Studio / Groq), update Render env (service restarts), update local `.env`.
- Leaked CLI token → `/logout` (deletes `~/.nightcli/auth.json`), sign in again; rotate nothing server-side.
- Leaked npm token → revoke on npmjs.com → Access Tokens.
- Leaked local `OPENAI_API_KEY` (local-only, never on Render) → revoke at OpenAI.

## 7. Re-run these checks

```powershell
# 1. Secrets in history / working tree
gitleaks git . --config .gitleaks.toml --no-banner --redact --log-opts="--all"

# 2. Dependencies
bun audit --production
bun audit

# 3. Tests + build
bun run typecheck; bun test; bun run build

# 4. Published package contents (after a release)
curl.exe -sL -o nightcli.tgz https://registry.npmjs.org/@nirajshaha/nightcli/-/nightcli-0.1.0.tgz
tar -tzf nightcli.tgz

# 5. Live probes
curl.exe -s -w "`n%{http_code}`n" https://nightcli-api-niraj.onrender.com/sessions   # 401
curl.exe -s -w "`n%{http_code}`n" https://nightcli-api-niraj.onrender.com/healthz    # 200
```
