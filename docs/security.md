# Security review — NightCLI (24 Dec 2026)

Scope: published CLI package `@nirajshaha/nightcli@0.1.0`, live API at <https://nightcli-api-niraj.onrender.com>, repo history, dependencies.

## TL;DR

- **No secrets exposed.** Package contents, git history and API checks are clean.
- **Dependencies:** `bun audit` found 82 advisories (2 critical, 29 high) — 71 fixed with in-range upgrades. One **low** production advisory remains (pinned by the AI SDK); the rest are dev-only Prisma CLI tooling.
- **The main remaining risk is resource abuse, not data breach.** Rate limiting is **not implemented yet** (planned for Session 12). Anyone can sign up (Clerk dev, ≤100 users) and "buy" 1000 credits with the Polar sandbox test card — spending **our free-tier Gemini/Groq quota and Neon compute**. There are **no paid AI keys on Render**, so the bill exposure is ₹0; worst case is degraded demo until quotas reset.

## 1. Secrets & published package

| Check | Result |
|---|---|
| gitleaks (full history, `.gitleaks.toml`) | 36 commits — **no leaks**. Only hit was a false positive on `clerkOAuthClientId` in `public-config.ts` (allowlisted: an OAuth client ID is public, sent in the login URL). |
| `.env` committed? | Never (gitignored). Server secrets live only in local `.env` and Render env vars. |
| Published tarball (`nightcli-0.1.0.tgz`, 16 files, 0.95 MB) | Scanned for OpenAI/Anthropic/Gemini/Groq/Polar/Clerk secrets, private keys, DB URLs, npm/GitHub tokens → **none**. Only public defaults: API URL, Clerk Frontend API host, OAuth client ID. |
| Package lifecycle scripts | None (`dev`, `build` only). No `postinstall` etc. |
| Runtime dependencies | `react-router` + optional native `@opentui/core-<platform>` packages; everything else bundled. |
| CLI token storage | `~/.nightcli/auth.json`; POSIX mode `0600`; Windows ACL = `SYSTEM`, `Administrators`, owner only. |

## 2. API authentication & data isolation

- Every protected route (`/sessions/*`, `/chat/*`, `/billing/checkout`, `/billing/portal`) runs `requireAuth`: Clerk OAuth access token validated per request (`acceptsToken: "oauth_token"`). Missing/invalid/expired → `401 {"error":"Unauthorized. Run /login to continue."}`.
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
- `/auth/callback` only ever redirects to `http://localhost:<port>/callback` (port must be a number from the base64 state); it is a relay, not an open redirect to external hosts. Low-risk hardening idea: also enforce port range 1024–65535.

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

**No paid keys on Render** (OpenAI/Anthropic keys are local-only). What an attacker can still consume:

| Resource | How | Bounded by |
|---|---|---|
| Gemini + Groq free-tier quota (server keys) | Sign up (open Clerk dev instance), `/upgrade` with sandbox test card `4242…` → 1000 fake credits → chat repeatedly | Provider free-tier RPM/RPD; currently **no app rate limit** |
| Neon compute (100 CU-hours/month free) | Many `/sessions`, `/chat`, or `/readyz` calls | Neon quota; `/readyz` is public and uncached |
| Render free instance (750 h/month) | Requests keep it awake | Free instance CPU/RAM; sleeps when idle |
| Polar sandbox org | Unlimited test checkouts | Sandbox only — no real money |
| Clerk dev instance | Open signups | 100-user cap |

**Gaps to close (recommended: pull the Session 12 protections forward):**

1. **Rate limits** — per-user sliding window: `/chat` ~10–20/min, `/billing/checkout` ~3/hour, `POST /sessions` ~20/min; optional IP-based limit for `/readyz`. Single Render instance → in-memory Map is enough for the demo (document the limitation).
2. **Daily budgets** — per-user daily message/token cap + a global daily chat cap to protect the shared free-tier AI quota.
3. **Input caps** — `title` max length (~200 chars), messages count/char cap (body limit is only 1 MB); also caps token cost per request.
4. **Credits gate race** — `requireCreditsBalance` only checks balance > 0 at start; concurrent requests can overspend. Rate limits reduce this; a proper fix reserves credits before streaming.
5. **`/readyz` caching** — cache the `SELECT 1` result for ~10 s to prevent DB-load spam.
6. **CLI-side risk (for the user running it, not the server):** in **BUILD** mode, model tool calls execute automatically (`onToolCall` → `executeLocalTool`) with **no confirmation prompt**. `bash` runs `bash -c` with the user's permissions inside the project folder (no sandbox); file tools block `..` paths lexically, but symlinks or bash can escape. Recommendation: add an approval prompt for `bash`/write tools (or default to Plan mode); README already warns to use a trusted folder.
7. **CI gates** — run `gitleaks` (with `.gitleaks.toml`) and `bun audit --production` in CI (Session 11); enable GitHub Dependabot alerts.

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
