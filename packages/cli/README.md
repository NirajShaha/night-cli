# NightCLI

An AI coding assistant that lives in your terminal — built with Bun, OpenTUI, Hono and the Vercel AI SDK.

This is the **public demo build**: sign in, get sandbox credits through Polar (test card only, no real money), and chat with free-tier **Gemini** and **Groq** models.

## Requirements

- [Bun](https://bun.sh) **1.5 or newer**
  - Windows: `powershell -c "irm bun.sh/install.ps1 | iex"`
  - macOS / Linux: `curl -fsSL https://bun.sh/install | bash`

## Run it

```bash
bunx @nirajshaha/nightcli
```

or install it globally:

```bash
bun add -g @nirajshaha/nightcli
nightcli
```

## First run

1. `/login` — opens your browser for sign-in; the tab ends at "Authenticated! You can close this tab."
2. `/upgrade` — opens the **Polar sandbox** checkout to get credits. Use test card `4242 4242 4242 4242`, any future date, any CVC. **No real money is charged.**
3. `/models` — pick a model. Default is `gemini-3.5-flash-lite`; alternatives include `gemini-3.6-flash` and Groq models `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`.
4. `/new` — start a session and ask anything. Use `/agents` to switch between **Build** (can read/edit files and run commands in the folder where you started the CLI — use it in a project folder you trust) and **Plan** (read-only).
5. `/sessions` — reopen older chats. `/usage` opens your billing portal in the browser (credits, invoices). `/upgrade` adds more credits. `/exit` quits.

Other commands: `/agents` (switch Plan/Build), `/theme`, `/logout`.

## Good to know

- **Sandbox payments only.** The public demo runs Polar in sandbox mode. Test cards work; real cards are never charged.
- **Demo AI keys are free-tier.** Free-tier providers may use prompts to improve their products — please don't paste secrets or private personal data into the demo.
- **Your token** is stored locally at `~/.nightcli/auth.json` (owner-only permissions). `/logout` removes it.
- **Free hosting sleeps.** The demo API runs on a free Render instance: the first request after ~15 minutes of quiet can take 30–60 seconds to wake up.
- **Models without keys:** OpenAI/Anthropic models are listed but need provider keys, which the public demo server does not have. Pick a Gemini or Groq model.

## Configuration (optional)

The CLI ships with public defaults for the demo (API URL, Clerk Frontend API, OAuth client ID — none are secrets). You can override them with environment variables, e.g. to point at a local API:

| Variable | Purpose |
|---|---|
| `API_URL` | API base URL (default: `https://nightcli-api-niraj.onrender.com`) |
| `CLERK_FRONTEND_API` | Clerk Frontend API URL used for login |
| `CLERK_OAUTH_CLIENT_ID` | Clerk OAuth client ID used for login |

## Links

- Source & issues: <https://github.com/NirajShaha/night-cli>
- Built with: [Bun](https://bun.sh), [OpenTUI](https://github.com/sst/opentui), [Hono](https://hono.dev), [Vercel AI SDK](https://ai-sdk.dev), [Clerk](https://clerk.com), [Polar](https://polar.sh)

MIT License.
