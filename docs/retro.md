# NightCLI — retro (Session 15, 25 Dec 2026)

## What shipped

- **Live:** https://nightcli-web.vercel.app · https://nightcli-api-niraj.onrender.com · `ghcr.io/nirajshaha/nightcli-server:latest` · npm `@nirajshaha/nightcli@0.1.0`
- **Code:** Bun monorepo — OpenTUI CLI, Hono API, Next.js 16 dashboard, Prisma/Neon, Clerk auth, Polar sandbox credits, Gemini + Groq models via AI SDK 6.
- **Quality:** 93 tests, CI (gitleaks, production audit gate, typecheck, tests, web lint, build) and CD (GHCR push, Trivy scan, Render deploy hook, `/version` commit wait, smoke tests); Sentry API errors + UptimeRobot monitors; ADR-001/002, deploy guide, runbook, security review, learning log.
- **Timeline:** 24–25 Dec 2026, ~15 sessions planned → Sessions 0–12 + 15 completed; Sessions 13 (Kubernetes) and 14 (AWS lab) deferred by decision. **33 merged PRs** in total (including the early scaffold PRs #1–#5 and PRs #12–#41), **93 tests**, live on free tiers, tagged **`v1.0.0`**.
- **Deliberately not claimed:** no production customers, no real payments (Polar sandbox), Clerk dev instance, K8s/AWS labs deferred, CLI `0.1.0` predates the dependency upgrades.

## What went well

1. **PR → CI → squash merge worked every time** — protected `main`, required `ci` check, conventional branches. Only one direct-to-main attempt was rejected by branch protection (Session 1), as designed.
2. **Fakes-first backend tests** (`mock.module` for DB/Polar/Clerk/AI stream via `app.request()`) stayed fast (~0.5 s for 93 tests) and caught real bugs (credits float noise, missing reply IDs, model availability).
3. **Documenting while building** — the learning log with revision questions and the Session 7 mock interview exposed real defects (model errors, callback port, dashboard API needs) before an interviewer would.
4. **CD design** — waiting for `/version` to equal the workflow commit SHA (not just `/healthz`) avoided a false green when Render still served the old instance; the same image pipeline also caught 13 HIGH Alpine CVEs via Trivy.
5. **Honest scope cuts** — cutting browser Sentry, and deferring K8s/AWS labs, kept the core product polished and shippable instead of collecting half-finished demos.

## What broke / surprises (and the fix)

- Vercel's build container ships Bun 1.3.14 → `--frozen-lockfile` rejected the Bun 1.5.0 lockfile → pinned `bunx bun@1.5.0 install --frozen-lockfile` + dummy `DATABASE_URL` for `prisma generate` in `packages/web/vercel.json`.
- Clerk `colorBackground: "transparent"` made the user-menu popover see-through and nearly invisible in light theme → solid `#111116` surfaces + styled popover + hidden dev footer; Clerk v7 `Variables` type rejected two color keys.
- `/dashboard/settings` wasn't a catch-all route → `<UserProfile />` threw and "Security" 404'd → moved to `settings/[[...rest]]/page.tsx`.
- `messageMetadata` ran before usage existed, so credits were never stored; assistant message IDs were `""`; float noise billed $0.28 as 29 credits → resolve `await result.totalUsage` in the stream `onFinish`, `generateMessageId`, round the ratio to 6 decimals.
- Polar sandbox pack is 1,000 credits for **$20**, contradicting our "1 credit = $0.01" copy; Polar rejects `example.com` emails and requires a full billing address; checkout limit is 3/hour/user → copy rewritten to "credits are a usage unit", throwaway valid-domain email + address for smoke tests, reused an unused checkout URL after hitting 429.
- Clerk dev sign-up has Cloudflare Turnstile — headless browsers hang on it; the user's real browser passed, and a Clerk Backend API sign-in ticket got Playwright into the dashboard for screenshots/video.
- UptimeRobot's sign-up disables all buttons until a valid website URL is entered; its GitHub OAuth state raced once. Sentry's GitHub OAuth had a disabled Authorize button until reload. Both worked on retry.
- Trivy's first scan failed on 13 HIGH CVEs in the floating Alpine base → `apk upgrade --no-cache` in the runtime stage.
- `bun audit --audit-level=high` over all deps fails with 4 HIGH in dev-only Prisma tooling → CI gate uses `--production --audit-level=high` (passes; 1 low prod tracked).
- Dependabot grouping all updates opened a 34-update PR → groups limited to minor/patch; majors open separately (PR #34).
- 404 console error on preview was the missing favicon (`src/app/icon.svg`).

## Five things to do differently

1. **Write the README from day 1 as a living document.** It stayed as the original 6-line setup note until Session 15 — the first thing a visitor sees was the last thing written. Update the README in every feature PR (features, env table, screenshots).
2. **Add observability at the first public deploy, not after CD.** Sentry + uptime + runbook should land with the first Render/Vercel deploy (Session 6/10) so provider failures and cold starts are visible while building the dashboard, not painted on at the end.
3. **Republish the CLI on every security/feature release (or automate it).** `@nirajshaha/nightcli@0.1.0` still bundles pre-audit dependencies because republishing needs a manual staged-publish approval; a release checklist / CI publish with provenance would keep npm in lockstep with the server.
4. **Spike third-party quirks before calling a feature "done".** Vercel's Bun version, Polar's pricing/email/address validation, Clerk's catch-all route requirement and popover theming each caused a post-"done" fix cycle. A 10-minute deploy/staging smoke as part of each Session's definition of done would expose them earlier.
5. **Automate the production journey.** The sign-up → checkout → chat → dashboard smoke was done manually with throwaway Playwright/browser scripts each time (and scripts lived in temp folders). Keep a committed `scripts/smoke-prod` + a dedicated synthetic test user, and run it from the Deploy workflow after the health checks.

## Keep doing

- One session per sitting, branch → PR → green CI → squash merge, and a learning-log entry with a revision question after every session.
- Writing limitations honestly (in README, security doc and resume bullets) — it makes the project easier to defend in interviews.
- Small, regular PRs: the pipeline ran green on ~20 merges, including docs-only changes, so releases never felt risky.
