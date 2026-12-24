# Learning log — NightCLI

Newest entries on top. 5–10 lines each: what I built, why, what broke, one revision question.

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
