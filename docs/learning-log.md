# Learning log — NightCLI

Newest entries on top. 5–10 lines each: what I built, why, what broke, one revision question.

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
