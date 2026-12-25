# Learning log — NightCLI

Newest entries on top. 5–10 lines each: what I built, why, what broke, one revision question.

## 25 Dec 2026 — Session 15: publish NightCLI v1.0.0 (README, retro, resume bullets, tag)

**Built**
- Root `README.md` rewritten from a setup stub into the project's front door: CI/Deploy/npm/license badges, live links, hero screenshot + screenshot table, Mermaid architecture diagram (CLI/web → Hono API → Neon/Clerk/Polar/Gemini+Groq; Actions → GHCR → Render; Sentry/UptimeRobot), repo layout, 3-command local run, hosted CLI quickstart, env table (names only), API surface + abuse limits + credit math, dashboard routes, testing, CI/CD, security, design decisions, honest limitations, docs index; MIT `LICENSE` added at repo root.
- `docs/resume-bullets.md` (6 truthful bullets, interview talking points, "don't overclaim" list), `docs/retro.md` (what shipped, surprises with fixes, 5 things to do differently), `docs/launch-post.md` (LinkedIn draft).
- `PROGRESS.md` complete (13/14 deferred, 15 done), learning-log entry, `AGENTS.md` state; annotated git tag **`v1.0.0`** pushed on the final merge commit.

**Verified**
- README links checked: every relative link exists (screenshots, docs, walkthrough video, env examples, LICENSE); facts match code/live (93 tests, 8 test files, rate limits, live `/version` + Sentry boolean, CD flow, known limitations).
- `bun run test` (93 pass), typecheck, web lint pass; PR CI + Deploy PR image/Trivy green; merge pipeline green; tag `v1.0.0` points at the final `main` commit.

**Broke / surprises**
- README had been untouched since day 0 (6-line setup notes) — exactly the "write docs as you go" gap the retro calls out.
- Plan asked for a 90-second demo/GIF + LinkedIn post; shipped the existing 33 s live walkthrough + a written launch-post draft instead of recording a duplicate video (documented honestly).
- CLI `0.1.1` republish (post-audit deps) still needs npm staged-publish approval — listed under known limitations, not hidden.
- Final PR count is 33 merged PRs (including early scaffold PRs #1–#5); corrected in the retro after checking the GitHub API instead of guessing.

**Revision question:** Walk me through what happens between merging a PR to `main` and the new API being verified in production — and which check prevents a false "deployed" result?

## 25 Dec 2026 — Session 12: observability + runbook

**Built**
- Server Sentry: `@sentry/bun@11.29.0` + `lib/sentry.ts` (`buildSentryOptions`, `initSentry`, `captureException`). Optional `SENTRY_DSN` / `SENTRY_ENVIRONMENT` in the env schema; release = `RENDER_GIT_COMMIT` (or local `SENTRY_RELEASE`), environment `production`/`development`, errors only (`tracesSampleRate: 0`, `sendDefaultPii: false`). Captures wired in `index.ts` (`onError` unhandled), `chat.ts` (provider stream failure, usage unavailable, credits calculation, Polar usage ingest) and `billing.ts` (balance fetch) with safe context: `request_id`, user id, `area`/`model` tags, session/message ids — no prompts, tokens or emails.
- `GET /version` now includes `monitoring: { sentry: boolean }` so a deploy can be verified as Sentry-enabled without exposing the DSN.
- Sentry org `nightcli` + project **`nightcli-api`** (created via GitHub login, renamed from `bun`); DSN added to Render env only (write-only ingest key, not in git); local verification event received as `BUN-1`.
- UptimeRobot connected via GitHub: two HTTP monitors, 5-minute checks, email alerts — `https://nightcli-api-niraj.onrender.com/healthz` and `https://nightcli-web.vercel.app`.
- `docs/runbook.md` written: service map, health commands, deploy flow, rollback (Vercel/Render/git revert/Neon branch), secret-rotation table (Clerk, Polar, Gemini/Groq, Neon, deploy hook, Sentry DSN, Vercel), logs & monitoring, incident checklist, known limits.
- Docs/env: `docs/deploy.md` (Render env table + Observability section + troubleshooting), `docs/security.md` (error-reporting bullet), `.env.example` observability vars; **93 tests** (4 new sentry tests + `/version` shape).

**Verified**
- Local: `bun run test` 93 pass, typecheck OK, `bun run build:server` (9.89 MB bundle), `bun audit --production --audit-level=high` passes (1 low prod below threshold), Docker build OK + Trivy scan exits 0.
- Sentry: local `captureException` with the project DSN flushed and appeared in Sentry Issues (`BUN-1`, project `nightcli-api`).
- UptimeRobot: API monitor **HTTP Up** (5 min, 1 of 50 monitors used), web monitor created for `https://nightcli-web.vercel.app` with email alerts enabled.
- Deployed via CD: merge → CI + Deploy green → GHCR image + Render deploy hook → live `/version` shows the merge SHA with `monitoring.sentry: true`.

**Broke / surprises**
- Sentry's GitHub sign-up redirected to GitHub's OAuth page where the Authorize button looked enabled but was `disabled` until a reload completed the flow; then created the org (`nightcli`) through the onboarding form.
- UptimeRobot's sign-up keeps Register/Google/GitHub buttons disabled until "Website to monitor" has a valid URL; the first GitHub OAuth attempt returned `access_denied` (state race) and a retry worked.
- Sentry SDK grew the server bundle from ~8.7 MB to 9.89 MB (still fine); no native issues and Trivy stays clean.
- Sentry browser SDK is intentionally skipped (plan says server-only is enough); web build/runtime errors stay in Vercel logs. `/version` stays tiny and safe (commit SHA + boolean).

**Revision question:** Why is Sentry's `release` set from `RENDER_GIT_COMMIT`, and why does `/version` expose `monitoring.sentry`? What do you check first if UptimeRobot emails that the API is down?

## 25 Dec 2026 — Session 11: CD pipeline (GHCR image by SHA → Render deploy hook → smoke tests)

**Built**
- `.github/workflows/deploy.yml` (push `main` / `pull_request` / `workflow_dispatch`): `build-image` builds `packages/server/Dockerfile` with Buildx (`load: true`, GHA cache) as `nightcli-api:ci`, then Trivy scans it (`CRITICAL,HIGH`, `ignore-unfixed: true`, exit 1 on findings). PRs stop there (no push; `deploy` skipped). On `main`/dispatch: GHCR login with `GITHUB_TOKEN`, tag + push `ghcr.io/nirajshaha/nightcli-server:sha-<short>` and `:latest`. `deploy` job: POST `RENDER_DEPLOY_HOOK_URL` (repo secret, never printed; 200/202 accepted), poll `GET /version` every 10 s up to 6 min until `commit == github.sha` **and** `/healthz` 200, then smoke-test `/healthz` 200, `/readyz` 200, `/sessions` 401 and the Vercel-origin CORS preflight 204; job summaries list tags + results.
- `GET /version` → `{ commit: RENDER_GIT_COMMIT | null }` (hex-validated; Render injects it) + test; returns `null` locally.
- Runtime image: `apk upgrade --no-cache` before creating non-root `app` (fixes 13 HIGH Alpine CVEs: `busybox`, `libcrypto3`/`libssl3`); Trivy clean; ~264 MB. GHCR package is public (anonymous pull verified).
- CI: `gitleaks-action@v3` (`fetch-depth: 0`, `.gitleaks.toml`, no comments/artifacts) + `bun audit --production --audit-level=high`.
- `.github/dependabot.yml`: weekly `bun` (minor/patch group), `github-actions` (minor/patch group), `docker` (`/packages/server`).
- Render: deploy hook created, `RENDER_DEPLOY_HOOK_URL` secret added, Auto-Deploy turned off.

**Verified**
- Local: **89 tests** pass, typecheck OK, Docker build OK, Trivy on the new image exits 0 (no HIGH/CRITICAL fixable).
- PR #30: CI green (gitleaks + audit + tests/build); Deploy `build-image` green on the PR with `deploy` skipped. Merge `b8028b1`: CI green; Deploy green — pushed `sha-b8028b1` + `latest`; Render deployed via **Deploy Hook** (33.3 s); live `/version` = `b8028b1…`, `/healthz` + `/readyz` 200, `/sessions` 401, preflight 204. `docker pull ghcr.io/nirajshaha/nightcli-server:sha-b8028b1` works anonymously.
- Dependabot immediately opened update PRs (#31 actions, #32 bun group). Small follow-up docs PR merged → pipeline ran again end-to-end on the new merge commit.

**Broke / surprises**
- First Trivy scan failed the gate: **13 HIGH** in Alpine 3.24.4 base packages (`busybox`, openssl libs) — the floating base tag is not auto-patched; `apk upgrade --no-cache` in the runtime stage clears them.
- `bun audit --audit-level=high` over all deps exits 1 with 4 HIGH in dev-only Prisma tooling (`effect`, `mysql2`); the CI gate uses `--production --audit-level=high`, which passes with only the 1 known low prod advisory (`@ai-sdk/provider-utils`).
- The deploy hook returns 200/202 immediately while the old instance still answers `/healthz` — waiting for `/version` to equal the exact commit SHA (Render's `RENDER_GIT_COMMIT`) is what makes the post-deploy check honest.
- Dependabot grouping everything produced a 34-update bun PR; grouping narrowed to minor/patch so majors open separately.
- GitHub's `packages` REST API returned 403 with the local git-credential token (no packages scope); verified GHCR anonymously via `ghcr.io/token` + `docker pull` instead.

**Revision question:** Why does the deploy job wait for `/version` to equal the workflow's commit SHA instead of just polling `/healthz` after calling the Render hook? What would a false green look like otherwise?

## 25 Dec 2026 — Session 10: deploy web to Vercel + close the live loop

**Built**
- Vercel Hobby project `nightcli-web` → **https://nightcli-web.vercel.app** (Git integration on `main`, Root Directory `packages/web`, 8 env vars for Production + Preview, server-only `CLERK_SECRET_KEY`).
- `packages/web/vercel.json`: install `cd ../.. && DATABASE_URL=…dummy bunx bun@1.5.0 install --frozen-lockfile`, build `bun run build` — Vercel's container Bun 1.3.14 rejected the Bun 1.5.0 lockfile; pinning matches local dev and CI.
- Render `CORS_ORIGIN=https://nightcli-web.vercel.app` + redeploy; `/billing/success` now returns a branded HTML "Payment complete" page with a **Back to NightCLI dashboard** link when `CORS_ORIGIN` is set (plain text otherwise).
- Live-run polish: Billing claimed "1 credit = $0.01" and showed a dollar balance while the Polar sandbox pack is 1,000 credits for a $20 test charge → credits presented as a usage unit (~$0.01 of model usage), pack/test-card details in the buying steps, removed `creditsToUsd`; transcripts render basic Markdown (bold, inline code, bullets, headings) with a dependency-free formatter.
- Re-recorded the landing walkthrough on the live production site (Playwright with a Clerk sign-in ticket for the synthetic test user: landing → Overview → Sessions → transcript → Credits & Billing) → `public/walkthrough.mp4` (33 s, 1280×720 H.264, 419 KB) + live-dashboard poster (1600×900); label 0:33.
- Screenshots saved in `docs/screenshots/` (landing, dashboard, sessions, session-transcript, billing, settings, polar-checkout, mobile dashboard/sessions/transcript).
- Docs: ADR-001 (keep Bun/Hono + Next.js dashboard), ADR-002 (deploy topology), `docs/deploy.md` (Vercel settings/env/CORS/production journey/troubleshooting), web README deploy section.

**Verified (live production)**
- Vercel deploy of `f0ad059` Ready in 33 s; `/` 200, `/preview` 404, `/dashboard*` 307 → `/sign-in?redirect_url=…`; `og:url` = Vercel URL; all 8 env var names present for Production + Preview.
- Real-browser sign-up (Clerk + Turnstile) → `/dashboard`; after Render `CORS_ORIGIN`: Overview, Sessions, Billing, Settings load real data with **zero console errors**.
- Render CORS: preflight `OPTIONS /billing/balance` from Vercel origin → `204` + `access-control-allow-origin: https://nightcli-web.vercel.app` + `allow-headers: Content-Type,Authorization,X-Request-Id`; evil origin gets no ACAO; `/healthz` + `/readyz` 200.
- Polar sandbox: checkout "1000 credits $20" → test card 4242 4242 4242 4242 + US billing address → `/billing/success` ("Payment complete · NightCLI") → balance **1000**. Checkout rate limit (3/h/user) was hit during testing (429 guard works); reused an unused checkout URL. Polar rejects `example.com` email domains.
- Chat on production (Clerk session token, `gemini-3.5-flash-lite`): streamed "pong"; saved reply has UUID id, usage 929 in / 1 out, **credits 1**; balance 1000 → 999; `GET /sessions` shows `creditsUsed: 1`; transcript page shows model, Build, 1 credit, 1.2 s, 930 tokens. Seeded 3 more chats → 4 sessions, 996 credits; UI shows all of it.
- Billing portal `POST /billing/portal` → Polar portal URL (200); unauthenticated `/dashboard` 307 → sign-in. CI green on PRs #25–#28; local tests 88 pass.

**Broke / surprises**
- Vercel container ships Bun **1.3.14**; `bun install --frozen-lockfile` on a Bun 1.5.0 lockfile fails "lockfile had changes, but lockfile is frozen" → `bunx bun@1.5.0 install --frozen-lockfile` in `vercel.json`; also needs a dummy `DATABASE_URL` for the server workspace `postinstall` (`prisma generate`).
- Polar charges **$20 for 1,000 credits** (test money), contradicting our "1 credit = $0.01" copy — fixed wording and removed the misleading dollar conversion.
- Polar checkout rejected the Clerk test email (`example.com` domain) and required a full US billing address before accepting the test card.
- Real model replies contain Markdown — rendered raw at first; added a small inline formatter.
- Clerk dev sign-up has Cloudflare Turnstile: headless Playwright hung on it, the real browser passed; a Clerk Backend API sign-in ticket got headless Playwright into the dashboard for screenshots/video (first load after the ticket raced to 401, reload worked). Backend session tokens expire ~60 s, so mint a fresh one per API batch.

**Revision question:** Why does the dashboard call the API directly from the browser instead of through Next.js server code, and what has to be true on Render for that to work?

## 25 Dec 2026 — Session 9: full dashboard screens + per-reply credit recording

**Built**
- Server: `POST /chat` resolves `await result.totalUsage` inside `toUIMessageStreamResponse.onFinish` (streamed finish metadata is written before usage exists) and stores `usage` + `credits` in the saved assistant message metadata; passes `generateMessageId` so replies get real ids instead of `""`. `GET /sessions` summaries add `creditsUsed` (sum of positive numeric `metadata.credits`). Fixed float noise in `convertUsdToCredits` (0.28 / 0.01 = 28.000000000000004 billed 29 → round the ratio to 6 decimals first). **88 tests** (chat persistence + ingest, usage-unavailable fallback, float-noise case; summary assertions extended).
- Web **Sessions**: `/dashboard/sessions` paginated list (10/page via `GET /sessions?limit&offset`, plain fetch with Bearer since the route stays arg-free in RPC types); shared `SessionRow` (now used by Overview too, linking to detail) shows model, mode, time, message count, credits; Previous/Next with `keepPreviousData`; skeleton, empty and error+retry states.
- Web **Session detail**: `/dashboard/sessions/[id]` fetches `GET /sessions/:id`; transcript bubbles with model/mode/credits/duration/tokens, tool-call rows (name, path/command summary, done/failed/pending), reasoning in `<details>`, 404-specific view, skeleton and error+retry.
- Web **Credits & billing**: `/dashboard/billing` live balance (credits + USD), Buy credits / Open billing portal via shared `usePolarRedirect` hook (Overview uses it too), "How credits work", sandbox test-card notes, CLI `/upgrade` + `/usage` hints.
- Web **Settings**: account summary card from Clerk `currentUser()` (name, email, user ID) + full-width `<UserProfile />`.
- Dev preview: `/preview?view=overview|sessions|session|billing` with `lib/demo.ts` (23 demo sessions → 3 pages, 6-message transcript, balance); shell highlights `activeHref` and shows a "preview" badge only in preview; added `src/app/icon.svg` favicon; removed `section-placeholder.tsx`.

**Verified**
- `bun run typecheck`, `bun run test` (**88 pass**), `bun run lint:web`, `bun run build` (cli + server + web) all pass.
- Playwright on the dev server: previews at 1440×1000 and 375×812 (dark + light), pagination clicks (10 → 10 → 3 rows, Next disabled on the last page, Previous works), mobile nav sheet, **zero console errors / failed requests** on `/`, all `/preview` views and `/sign-in`; signed-out `/dashboard/sessions`, `/dashboard/sessions/demo_1`, `/dashboard/billing`, `/dashboard/settings` all 307 → sign-in.
- Real AI SDK check (temp script with `MockLanguageModelV3` + `simulateReadableStream`): `await result.totalUsage` inside `toUIMessageStreamResponse.onFinish` resolves to full usage; `generateMessageId` sets `responseMessage.id`.
- Not tested live yet: signed-in pages against Render (needs Vercel + `CORS_ORIGIN` + Clerk origins in Session 10); new chats will show real `creditsUsed` after that.

**Broke / surprises**
- Stored assistant messages had `id: ""` (AI SDK default without `generateMessageId`) — duplicate React keys and ambiguous message matching; fixed with `generateMessageId: () => crypto.randomUUID()` and id+index keys in the transcript.
- The Session 8 code set `completedUsage` in `streamText.onFinish`, which ran after `messageMetadata({ part: finish })` had already produced metadata, so `usage` was never saved; resolving `totalUsage` inside the response `onFinish` fixes persistence and ingestion timing.
- Float noise in credits: an exact $0.28 became 29 credits via `Math.ceil(0.28 / 0.01)`; rounding the credit ratio to 6 decimals before `ceil` fixes it (partial credits still round up).
- The only console 404 was the missing favicon (`src/app/icon.svg`).
- `GET /sessions` stays argument-free in Hono RPC for the CLI, so the paginated list in the web uses a small `fetch` with `limit`/`offset` and the same Bearer token.

**Revision question:** Why is `result.totalUsage` resolved in `toUIMessageStreamResponse`'s `onFinish` instead of `messageMetadata`, and why must the server (not the client) compute and store `credits`?

## 25 Dec 2026 — Session 8: Next.js dashboard scaffold + walkthrough video

**Built**
- API support for the web app: `lib/auth.ts` accepts Clerk `session_token` (browser) as well as `oauth_token` (CLI); `GET /billing/balance` (60/min per user) returns `{ credits }`; `GET /sessions` returns summaries `{ id, title, createdAt, updatedAt, messageCount, model, mode }` (from message metadata, no message content) with `limit` 1–100 (default 50) + `offset` 0–10000; `POST /chat` rejects models whose provider key is missing with a friendly 400 (`isChatModelConfigured`) and stream `onError` logs `chat_stream_failed` then returns one generic message; `/auth/callback` requires an integer port 1024–65535. **85 tests** (10 new), 690 `expect()` calls.
- `packages/web`: Next.js 16.5.3 App Router, React 19.3.1, Tailwind CSS v4 (`@tailwindcss/turbopack`), shadcn `base-nova` (Base UI), Clerk 7.15.3 (`@clerk/themes` dark + custom appearance), SWR, typed Hono RPC client `hc<AppType>` (hono pinned to the server's 4.13.26) sending `Authorization: Bearer <Clerk token>`.
- Landing (`/`): dark-first SaaS design — glass header, gradient/grid hero with a pure-CSS terminal mock, walkthrough video card + modal, 6 feature cards, 3-step quickstart, CTA, footer; light theme via `next-themes`; responsive at 375 px and 1440 px.
- Auth + dashboard: `src/proxy.ts` = `clerkMiddleware()`; `/sign-in` + `/sign-up` catch-alls; `/dashboard` layout + page call `await auth.protect()`; sidebar/topbar shell (mobile Sheet); Overview fetched live via SWR (stat cards, recent sessions, 7-day activity bars, copy-command card, Buy credits / Billing portal buttons) with skeletons, error+retry and empty states; `/dashboard/settings` embeds Clerk `<UserProfile />`; `/sessions` and `/billing` are placeholders for Session 9; `/preview` (demo data, 404 in production) used for screenshots/video.
- Walkthrough media: Playwright (Chrome channel, fake cursor, clipboard permission) recorded 1280×720 landing scroll + `/preview` copy-command click; ffmpeg trimmed the white intro, added fades, encoded H.264 MP4 (CRF 25, yuv420p, faststart) → `public/walkthrough.mp4` (31 s, 1.3 MB) + 1600×900 `walkthrough-poster.jpg`.
- CI/scripts: `typecheck` and `build` include web; `lint:web`; Dockerfile copies `packages/web/package.json` for the frozen-lockfile install; CI passes dummy build-time Clerk env (valid-format `pk_test_…`).

**Verified**
- `bun run typecheck`, `bun run test` (85 pass), `bun run lint:web`, `bun run build` (cli + server + web) all pass. `next start` on :3002: `/` 200, `/preview` 404, `/dashboard` 307 → `/sign-in?redirect_url=…`, `/walkthrough.mp4` 200 (1,323,760 bytes), poster 200.
- Playwright checks on the dev server: landing + dashboard at 1440×1000 and 375×812, light theme renders, video dialog opens → plays (`duration 31.04`, 1280×720, `readyState 4`) → Escape closes.
- Not tested yet: signed-in flow with a real Clerk account against the live Render API (needs Vercel + Clerk redirect/CORS setup — Session 10).

**Broke / surprises**
- `@clerk/themes` 2.4.57: `baseTheme` is deprecated → `appearance={{ theme: dark }}`; `UserButton` dropped `afterSignOutUrl` → put it on `ClerkProvider`.
- First `next dev` request returned 500 "Missing secretKey": `auth()` / `auth.protect()` are server-side and need `CLERK_SECRET_KEY` in `packages/web/.env.local` (never `NEXT_PUBLIC_*`).
- `lucide-react` 1.x removed brand icons (no `Github` export) → small custom `GithubIcon` SVG; ESLint `react-hooks/set-state-in-effect` rejected `useEffect(() => setMounted(true))` → `useSyncExternalStore` mounted flag.
- Web tsconfig needed `allowImportingTsExtensions` because `AppType` pulls in `@nightcli/database` sources that import with `.ts`; `zValidator("query")` on `GET /sessions` would have made the CLI's RPC `$get()` require an argument → parsed the query by hand.
- Next's default `.gitignore` (`.env*`) also hid `.env.example` → added `!.env.example`; `next build` prerenders pages that construct `ClerkProvider`, so CI needs syntactically valid dummy Clerk keys (the placeholder pk must really be `pk_test_<base64>`).

**Revision question:** Why does the API accept both Clerk `oauth_token` and `session_token`, and why must `GET /sessions` stay argument-free in its Hono RPC type for the CLI?

## 25 Dec 2026 — Session 7: revision day (mock interview, no code changes)

**Built**
- Mock interview + revision notes kept outside the repo: `qa/nightcli/session-07-interview-qa.md` (8 rounds: architecture, auth, credits/Polar, AI/models, migrations, reliability/security, Docker/CI-CD, rapid-fire) plus a verified defect list and suggested fixes.
- No application code changed. Triage: model-availability error + generic stream error + `/auth/callback` port validation + dashboard API additions → Session 8; CLI tool-call confirmation + first-message trim + CLI 0.1.1 republish → later sessions; gitleaks / `bun audit` / Trivy / Dependabot in CI → Session 11.

**Why**
- Explaining the system out loud and checking every claim against the code is how weak spots surface before an interviewer finds them.

**Verified**
- Defects in the Q&A were checked against the source and the live API; `main` = `8aefb18`; 75 tests at that point.

**Revision question:** Where is the trust boundary in CLI login — why is the API's `/auth/callback` only a relay, and what does PKCE protect?

## 24 Dec 2026 — Security hardening (pulled forward from Session 12)

**Built**
- `src/lib/rate-limit.ts`: `SlidingWindowLimiter` (per-key timestamp list; allows N per window; returns `retryAfterSeconds`; sweeps stale keys) and `DailyCap` (per-key counter resetting at UTC midnight; `retryAfterSeconds` until midnight).
- `src/middleware/rate-limit.ts` — middleware built on `c.get("userId")`, each 429 carries `Retry-After`:
  - `POST /chat`: 20/min per user, 100/day per user, 300/day global (two `DailyCap`s: per-user, then `"global"`).
  - `POST /sessions`: 20/min per user; `POST /billing/checkout`: 3/hour per user; `POST /billing/portal`: 10/min per user.
  - distinct messages for per-minute vs daily vs global limits; test helpers reset all or only window counters.
- Input caps: session `title` trimmed, 1–200 chars; chat ≤ 100 messages and ≤ 200,000 chars of JSON (a single 1 MB request could otherwise burn a day of free token quota).
- `src/lib/readiness.ts`: `createReadinessProbe` caches the `SELECT 1` result for 10 s → `/readyz` triggers at most ~1 DB query per 10 s.
- Order on `/chat`: rate limit → daily per-user → daily global → credits check → validator → handler. Abuse attempts count toward limits even if they end in 402/400 (intentional).

**Verified**
- **75 tests pass** (18 new: 7 limiter/daily-cap unit, 2 readiness unit, 9 route-level), 659 `expect()` calls; typecheck + build pass; CI-like run with `.env` removed passes.
- Route tests: 20 chat attempts → 21st is 429 with `Retry-After` (another user is unaffected); per-user daily 100 cap; shared global 300 cap across users; session-create 20/min; checkout 3/hour (mocked Polar called only 3 times); title > 200 / blank → 400; > 200k-char chat → 400; > 100 messages → 400; cached `/readyz` failure persists until reset.

**Notes / limits**
- In-memory, per instance: resets on restart and is not shared across instances (fine for one Render instance; move to Redis/Postgres when scaling).
- Still open: credits gate race (concurrent requests can overspend), CLI BUILD-mode tools run without confirmation (user-side), npm CLI 0.1.0 predates the dependency upgrades.

**Revision question:** Why are the rate limits checked *before* the credits check and validation? What breaks with two Render instances?

## 24 Dec 2026 — Session 6b: published CLI to npm (`@nirajshaha/nightcli@0.1.0`) + security audit

**Built**
- `packages/cli/src/lib/public-config.ts`: baked public defaults (prod API URL `https://nightcli-api-niraj.onrender.com`, Clerk Frontend API, OAuth client ID — no secrets); `getCliConfig(env)` allows env overrides for local dev. `api-client.ts` + `oauth.ts` use it.
- `bin/nightcli`: `#!/usr/bin/env bun` + `import "../dist/index.js"` (no dotenv, no `.env`).
- Package: **`@nirajshaha/nightcli@0.1.0`**, MIT, `publishConfig.access=public`, files `dist bin README LICENSE`; build libraries in devDependencies; runtime deps only `react-router` + platform optional `@opentui/core-{platform}@0.2.15` (the bundle dynamically imports the native package). 3 new config tests → **57 tests**.
- README for npm users + LICENSE; workspace root renamed `nightcli-workspace`.

**What broke on the way to publishing (all fixed)**
- Unscoped name `nightcli` → npm 403 "too similar to existing package night-cli" → published under the user's scope `@nirajshaha/nightcli` (command stays `nightcli`).
- First tarball test failed at runtime: `Cannot find module '@opentui/core-win32-x64'` → added 6 platform native packages as `optionalDependencies`; also `react-router/dom` stayed external in the bundle → kept `react-router` as a dependency.
- npm 2FA: `bun publish` ignored `~/.npmrc` token and used web auth; the publish went through **npm staged publishing** (public placeholder `0.0.0-stage` created, real `0.1.0` pending) → approved in npmjs.com → **Staged Packages**. `latest` is now `0.1.0`.
- Checkout credit mix-up while testing two accounts: Polar attached the 13:00 payment to the old customer (`arohikanawade`) because the browser had that Polar session/email; new user `ofpro8319` still had 0. Retried with a clean browser → new Polar customer `2bc04b54…` got 1000 credits (999 after one chat). Lesson: one browser profile per test account for Polar sandbox.

**Verification**
- Fresh-cache `bun add @nirajshaha/nightcli` → 0.1.0 (6 packages); installed bin renders; `bunx @nirajshaha/nightcli` from an empty folder renders. User login/upgrade/chat works.
- Published tarball scan: 16 files, no secrets, no lifecycle scripts, only public defaults.
- `bun audit`: 82 advisories (2 critical, 29 high) → `bun audit fix` fixed **71 in 8 packages** (hono 4.13.26, react-router 7.18.5, zod 4.6.6, undici 7.30.1, ws 8.23.0/7.5.14, fast-uri 3.1.9, cross-spawn 7.1.1, shell-quote 1.11.0). Remaining: 1 low production (`@ai-sdk/provider-utils` pinned by AI SDK) + 10 dev-only Prisma tooling. Typecheck/57 tests/build pass after upgrade.
- gitleaks full history: only false positive was `clerkOAuthClientId` → added `.gitleaks.toml` allowlist for `public-config.ts` → **no leaks** (36 commits).
- Live API probes: 401 on all protected routes (no/bad token), 404 unknown, 413 on 1.1 MB body, no CORS headers for evil origin, secure headers present.
- Findings + threat model + remaining recommendations in **`docs/security.md`**.

**Open gaps (documented, not yet fixed)**
- No rate limiting / daily budgets yet (Session 12) → sandbox credits are free, so anyone who signs up can consume free-tier Gemini/Groq quota and Neon compute. No paid keys on Render, so no bill.
- CLI BUILD mode executes `bash`/write tool calls automatically (no confirmation prompt) — user-side risk; README warns.

**Revision question:** Why is the Clerk OAuth client ID safe to ship to every CLI user while the Clerk secret key is not? What is the worst thing an abuser can do to the demo today, given there are no paid keys on the server?

## 24 Dec 2026 — Session 6: deploy the API to Render (live)

**What was done**
- Created a Render **Web Service → Docker** from `NirajShaha/night-cli` (branch `main`, root context, Dockerfile `packages/server/Dockerfile`, region Singapore, Free instance, health check `/healthz`, auto-deploy on `main`). Service URL: **https://nightcli-api-niraj.onrender.com**.
- Render env vars (names only): `DATABASE_URL` (Neon pooled), `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_CREDITS_METER_ID`, `POLAR_SERVER=sandbox`, `GEMINI_API_KEY`, `GROQ_API_KEY` (value of local `GROQ_GEMINI_KEY`). **No** OpenAI/Anthropic keys, no `DIRECT_URL`, no `PORT` (Render sets it).
- Clerk OAuth app: added redirect URI `https://nightcli-api-niraj.onrender.com/auth/callback` (kept localhost one).
- Wrote `docs/deploy.md` (settings, env table, smoke commands, migrations note, troubleshooting/rollback).

**Verified from here (curl)**
- `GET /healthz` → 200 `{"status":"ok"}`; `GET /readyz` → 200 `{"status":"ok","checks":{"database":"ok"}}` (Neon; ~5 s cold); `GET /sessions` → 401; `GET /billing/success` → 200 text.
- `GET /auth/callback` with a valid state → 302 to `http://localhost:4567/callback?code=…&state=…`; missing params → 400; bad state → 400.

**Verified by user (CLI against production)**
- `$env:API_URL="https://nightcli-api-niraj.onrender.com"; bun run dev:cli` → `/login` (Clerk redirect through Render and back to localhost) → credits (Polar sandbox test card) → `/new` chat works against the Render-hosted API.

**Surprises / notes**
- Render build logs confirm the server listens on Render's `PORT=10000` (our `env.PORT` change from Session 3 was required).
- Render's health probes hit `/healthz` every ~5 s — visible as JSON request logs.
- Render auto-deploys every push to `main` for now (no CI gate) — Session 11 fixes that with a CI-gated deploy (GHCR image + deploy hook).
- On this machine `npm` (the .ps1 wrapper) is blocked by PowerShell execution policy; `npm.cmd` works (v11.20). No `~/.npmrc` yet → npm publish in Session 6b needs a login.

**Revision question:** Why does a cold first request to the free Render service take ~1 minute, and which parts (build vs runtime, DB vs API) are slow for which reason?

## 24 Dec 2026 — Session 5: Neon + first Prisma migration

**Found first**
- `DATABASE_URL` in `.env` already pointed to a **Neon pooled** URL (`…-pooler.c-7.us-east-1.aws.neon.tech/neondb`).
- Neon already had `Session` (3 rows) and an **empty** `_prisma_migrations` table — tables were created earlier outside migrations. The repo had **no** `prisma/migrations` folder.

**Built**
- `prisma.config.ts`: migration datasource = `process.env.DIRECT_URL || env("DATABASE_URL")`. Runtime code (`src/client.ts`) keeps using `DATABASE_URL` (pooled). `.env.example` documents `DIRECT_URL` (Neon: `DATABASE_URL` without `-pooler` in the host).
- Generated the first migration with `prisma migrate dev --name init` against a throwaway Docker Postgres (`DIRECT_URL` override → `127.0.0.1:5433`): `prisma/migrations/20261224112713_init/migration.sql` (`CREATE TABLE "Session"` + `Session_userId_idx`) and `migration_lock.toml`.
- **Baselined Neon** instead of re-running CREATE TABLE: `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` → "No difference detected"; then `prisma migrate resolve --applied 20261224112713_init` recorded the migration in `_prisma_migrations` without changing data.
- Added `DIRECT_URL` to local `.env` (derived from `DATABASE_URL` by removing `-pooler.`; never printed).

**Verified**
- Neon (direct URL via `.env DIRECT_URL`): `migrate deploy` → "No pending migrations to apply", `migrate status` → "Database schema is up to date!".
- Neon (pooled runtime URL, same as the app): sees `Session` + `_prisma_migrations`; **3 Session rows preserved**; migration record applied; `db.session.findFirst()` returns a row.
- Fresh empty Docker Postgres: `migrate deploy` applied the init migration; `\dt` shows `Session` + `_prisma_migrations`; second deploy → "No pending migrations to apply" (idempotent). Stack stopped afterwards.

**Why baseline instead of plain deploy**
- `migrate deploy` on a DB that already has the tables but no migration record fails (`CREATE TABLE` → already exists). With the schema diff confirmed identical, marking it applied is the safe path for existing data.

**Revision question:** Why do migrations need the direct (non-pooled) Neon URL while the app can use the pooled URL? What would you do if `migrate diff` had shown a difference?

## 24 Dec 2026 — Session 4: Docker (multi-stage image + compose)

**Built**
- `packages/server/Dockerfile`, two stages:
  - **builder** (`oven/bun:1.5.0-alpine`): copies `package.json` + `bun.lock` + each workspace `package.json` first → `bun install --frozen-lockfile --ignore-scripts` (cached layer); copies tsconfig + server/shared/database sources; dummy `ENV DATABASE_URL` (only to load `prisma.config.ts`); runs `prisma generate` then `bun build` → one 8.66 MB `dist/index.js`.
  - **runner** (`oven/bun:1.5.0-alpine`): adds non-root user `app`, copies only `index.js`, `ENV PORT=3000`, `HEALTHCHECK` (`wget /healthz` every 30 s), `CMD ["bun", "index.js"]`.
- `.dockerignore`: excludes `node_modules`, `dist`, `.env*` (never sent to the Docker daemon), `.git`, tests, docs.
- `docker-compose.yml`: `postgres:17-alpine` (named volume, `pg_isready` healthcheck, host `127.0.0.1:5433`), `server` builds the Dockerfile, waits for Postgres healthy, gets the container DB URL + secrets from the local `.env` via variable substitution, host port `${HOST_PORT:-3000}:3000`.
- Why `--ignore-scripts`: the server postinstall runs `prisma generate`, which needs the Prisma schema files that aren't copied yet during the cached dependency layer. We run it explicitly after COPY.

**Verified (real Docker Desktop, linux/amd64)**
- `docker build` OK; image **254 MB** (almost all is the Bun base; our app is a single 8.66 MB file). The bundle alone also ran from an empty temp folder (no `node_modules`): `/healthz` 200, `/readyz` 200.
- `HOST_PORT=3001 docker compose up -d --build` → postgres healthy, server healthy after ~4 s.
- `/healthz` 200 with secure headers + echoed `X-Request-Id: compose-check-12345`; `/readyz` 200 against the container Postgres (`SELECT 1`); `/sessions` 401; POST of a 1.1 MB body → 413; `docker compose logs server` shows JSON request lines with `requestId`, `status`, `durationMs`.
- `docker compose exec server id` → `uid=100(app) gid=101(app)`; `/app` contains only `index.js`; no `node_modules`, no `.env`.

**Surprises / notes**
- Host port 3000 was busy (local dev server), so compose was tested with `HOST_PORT=3001`; the default mapping stays 3000. Host Postgres port is 5433 so both DBs can run at once.
- Container DB has **no tables yet** (no migrations until Session 5) — `/readyz` only proves the connection works; it is not a schema check.
- Container startup prints Bun's `Started server:` line and a Clerk telemetry notice before our JSON logs — those lines are not ours.

**Revision question:** Why run `bun install --ignore-scripts` and then `prisma generate` separately in the builder? What does the two-stage split save in image size and attack surface?

## 24 Dec 2026 — Session 3: hardening (env, health, CORS, request id, JSON logs, body limit)

**Built**
- `src/env.ts` — **zod** schema + `parseEnv()` that lists every problem at once; also `parseCorsOrigins()`. `src/config.ts` parses `process.env` once on import, so the server fails at boot with a clear message. `lib/auth.ts`, `lib/polar.ts`, `lib/models.ts` now read this one validated `env` object instead of raw `process.env` + ad-hoc throws.
  - Required: `DATABASE_URL` (must start with `postgres://` or `postgresql://`), `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `POLAR_ACCESS_TOKEN`, `POLAR_PRODUCT_ID`, `POLAR_CREDITS_METER_ID`.
  - Defaults: `PORT` (coerced number 1–65535, default 3000), `POLAR_SERVER` (`sandbox` | `production`, default `sandbox`).
  - Optional: AI keys, `CORS_ORIGIN` (comma-separated browser origins).
- `src/index.ts` — `app = new Hono<AppEnv>()`; middleware order: **request id → request logger → secureHeaders → 1 MB body limit → CORS (only when `CORS_ORIGIN` set) → routes**; health endpoints; structured error logs; default export now uses `env.PORT` (fixes Render's PORT requirement).
- `GET /healthz` → `200 { status: "ok" }` (no dependencies). `GET /readyz` → runs `SELECT 1` through Prisma; `200 { status: "ok", checks: { database: "ok" } }` or `503 { status: "error", checks: { database: "error" } }` (details go to the error log, not the response).
- Request id: accepts an incoming `X-Request-Id` only if it matches `^[A-Za-z0-9._:-]{8,128}$`, otherwise generates a UUID; always returned in the response header and attached to the request log.
- JSON logs (`src/lib/logger.ts`): one line per request with `requestId, method, path, status, durationMs` (+ `userId` when logged in); `chat.ts` Polar failure log converted from `console.error` text to JSON too.
- Body limit: 1 MB → `413 { error: "Request body is too large" }`.
- `.env.example` completed (added missing required `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, plus `PORT`, `CORS_ORIGIN`, `ANTHROPIC_API_KEY`).

**Verified**
- **54 pass, 0 fail, 140 expect() calls** (33 previous + 9 env/CORS-parsing + 12 route-level: health 3, request-id/logging 5, CORS 3, body limit 1). `typecheck`, `build` pass; CI-like run with `.env` renamed away passes.
- Boot with no env at all exits code 1 with `Invalid environment variables:` and the list of missing names (DATABASE_URL, CLERK_SECRET_KEY, …).
- Live server on port 3100 with the real `.env`: `/healthz` 200, `/readyz` 200 (first DB round-trip ~2.7 s cold), `/sessions` without token 401, echoed `X-Request-Id: live-check-12345`, JSON access log lines in stdout.

**Surprises / notes**
- Hono already ships `requestId()` and `secureHeaders()`; wrote a small custom request-id middleware only to reject unsafe client-supplied values (header/log injection) instead of echoing anything.
- The local shell has `NODE_TLS_REJECT_UNAUTHORIZED=0` in the Windows **user** environment (not from this repo). The server printed a warning. Never put that variable on Render — it disables TLS certificate checks.

**Revision question:** In one sentence each: what is the difference between `/healthz` and `/readyz`, and why should `/readyz` return 503 instead of crashing the process?

## 24 Dec 2026 — Session 2: real tests (credits + routes)

**Built**
- Exported `app` from `packages/server/src/index.ts` so tests can call `app.request(path, init)` — real Hono middleware, validators and handlers, no port opened.
- `src/lib/credits.test.ts` (**11 tests**): gpt-5-nano input/output pricing, rounding partial credits up (300k input → $0.015 → 2 credits), minimum 1 credit for any non-zero cost, 0 tokens → 0 credits, new google/groq pricing (280 and 75 credits), missing/non-integer/negative/NaN/Infinity tokens throw, unknown provider throws, model from another provider throws.
- `src/app.test.ts` (**22 tests**): fakes registered with `mock.module` BEFORE importing the app — in-memory `fakeDb.session`, `polarState` (balance, throw flag, recorded checkout/portal calls), and a fake Clerk that maps `user_1-token` / `user_2-token` to users.
- Route coverage: 401 without/invalid token on sessions and chat; checkout/portal 401 + 200 with URL and correct `customerExternalId`; public `/billing/success`; list = own sessions only, newest first, list fields only; get own session with messages; 404 for another user's / unknown session; create 201 owned by caller; 402 with zero credits (nothing created); 503 when balance check throws; 400 for missing/non-string title.

**Why this shape**
- The routes talk to three outside systems (Postgres, Polar, Clerk). Replace each at the module boundary with a fake we control, then test the real HTTP layer end-to-end. No database, no network, no Clerk account, deterministic and free.

**Verified**
- Local and CI-like env (`.env` renamed away, dummy `DATABASE_URL`): **33 pass, 0 fail, 87 expect() calls**; `typecheck` and `build` pass.
- Surprise check: `/sessions/*` and `/chat/*` middleware DO match the bare `/sessions` and `/chat` paths — proven by the 401 tests (not assumed).

**Gotcha to remember**
- ES module `import` statements are evaluated before file code runs, so a static `import { app } from "./index"` would load the real Polar/Clerk/DB modules before `mock.module` registers the fakes. Solution: static import only `bun:test`, call `mock.module(...)`, then `const { app } = await import("./index")`.
- Bun runs test files in one process; module mocks are process-wide. Keep mocked-module tests together so one file's fakes don't surprise another.

**Revision question:** Why does `app.test.ts` use `await import("./index")` after `mock.module(...)` instead of a normal top-level static import? What would happen if `credits.test.ts` imported the app first?

## 24 Dec 2026 — Session 1: baseline CI + first smoke test

**Built**
- Root scripts: `typecheck` (`tsc --noEmit` for shared + server + cli), `test` (`bun test`), `build` (`build:cli` + `build:server`); added `typescript` (7.1.2) as a root devDependency.
- `packages/shared/src/models.test.ts`: 4 smoke tests — default model exists, model ids are unique, every model has positive pricing, Gemini + Groq providers are present.
- `.github/workflows/ci.yml`: on PR + push to `main`, Ubuntu runner, Bun 1.5.0, `bun install --frozen-lockfile` → `typecheck` → `test` → `build`; concurrency cancels old runs; `permissions: contents: read`; job env has a **dummy `DATABASE_URL`** only so `prisma generate` can load `prisma.config.ts`.
- Branch protection on `main` (via GitHub API): pull request required (0 approvals — solo repo), `ci` status check required and branch must be up to date, linear history, no force-push/delete, rules enforced for admins.
- gitleaks v8.30.1 full-history scan: 17 commits, **no leaks** (`.env` was never committed).
- Docs: `AGENTS.md` (project guide), `PROGRESS.md` (session checklist).

**Verified**
- Local: `bun run typecheck`, `bun run test` (4 pass), `bun run build` all pass.
- Simulated CI environment (`.env` temporarily renamed away, dummy `DATABASE_URL`): `bun install --frozen-lockfile` + typecheck + test + build all pass.
- PR #12 (models + CI): GitHub Actions `ci` green → squash-merged to `main` = `4bf2185`, branch deleted.
- Follow-up docs PR (#13, these notes): direct push to `main` was rejected by branch protection, CI ran and passed, squash-merged.

**What broke / surprises**
- `prisma.config.ts` calls `env("DATABASE_URL")` when the config file loads, so even `prisma generate` fails without it (verified by temporarily removing `.env`). Fix was CI env only — no code change yet.
- `bun add -d typescript` installed **TypeScript 7.1.2** (new major in 2026) — all three tsconfigs pass unchanged; its binary appears as `node_modules/.bin/tsc.exe` on Windows.
- No `gh` CLI on this machine: PR create/merge, branch protection and run checks were done with the GitHub REST API using the credential Git already had (token never printed).

**Revision question:** Why does CI need a `DATABASE_URL` even though no test connects to a database? What does `bun install --frozen-lockfile` protect against?

## 24 Dec 2026 — Session 3b (done early): add free Gemini + Groq models

**Built**
- Installed `@ai-sdk/google@3.0.156` and `@ai-sdk/groq@3.0.86` (3.x line matches the repo's `ai@6`; 4.x providers are for the newer spec).
- Added 5 models to `packages/shared/src/models.ts`: `gemini-3.5-flash-lite`, `gemini-3.6-flash` (`google`), `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` (`groq`) — each with pricing so credit math works. Existing Anthropic/OpenAI entries untouched.
- `packages/server/src/lib/models.ts`: added `createGoogleGenerativeAI({ apiKey: GEMINI_API_KEY })` and `createGroq({ apiKey: GROQ_API_KEY ?? GROQ_GEMINI_KEY })` resolvers. Lazy key lookup so a missing key only fails when that provider's model is used.
- Default model changed from `gpt-5-nano` to `gemini-3.5-flash-lite` (the public Render server will only have free Gemini/Groq keys).
- Fixed `/models` in CLI: the dialog already reads `SUPPORTED_CHAT_MODELS`, so adding entries was enough; also removed an unused broken import (`@nightcli/database/enums`) from `models-dialog.tsx` that made CLI typecheck fail.

**Verified (real keys, real calls through the server's own resolver + `streamText` + tools)**
| Model | Reply to "17 + 25?" | Time | Notes |
|---|---|---|---|
| gemini-3.5-flash-lite | "17 + 25 is 42." | ~1.0 s | default; 292 in / 11 out tokens |
| gemini-3.6-flash | "17 + 25 equals 42." | ~16 s | thinking model (127 out tokens), slow for chat |
| openai/gpt-oss-120b (groq) | "The sum of 17 and 25 is 42." | ~0.6 s | |
| openai/gpt-oss-20b (groq) | "17 plus 25 equals 42." | ~0.5 s | |
| qwen/qwen3.8-27b (groq) | "42." | ~0.3 s | |
- Tool calling (the same client-side `readFile` tool the app uses): Gemini 3.5 Flash-Lite and Groq gpt-oss-20b both emitted `readFile {"path":"package.json"}` and finished with `tool-calls`.
- `tsc --noEmit` passes for shared, server, cli; `bun run build:cli` and server bundle build pass.

**What broke / surprises**
- The old Groq key in `.env` was expired (401). User created a new one and replaced `GROQ_GEMINI_KEY` in `.env` — code reads `GROQ_API_KEY` first, then `GROQ_GEMINI_KEY` as fallback, so it works without renaming.
- Tried `gemini-3.8-flash` → 503 "experiencing high demand"; `gemini-3.7-flash` → timed out; `gemini-2.5-flash-lite` → 404 (retired). Left them out; added the two that answered reliably.
- Gemini 3.6 Flash spends thinking tokens even on "reply OK" (89 thoughts tokens), so it is slow/expensive per reply — fine as a "smarter" option, not the default.

**Revision question:** Why does the server create its own `createGroq(...)` provider instance instead of using the default `groq` export? (Hint: env variable name + lazy key lookup.)
