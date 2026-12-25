# ADR-002 — Deploy topology: Render API + Neon + Vercel web + Clerk dev + Polar sandbox

- **Status:** Accepted
- **Date:** 25 Dec 2026
- **Context:** NightCLI needs public HTTPS URLs for the API and dashboard at $0, a real database, real OAuth login, sandbox payments, automatic deploys from `main` behind PR + green CI, and a path to CI-gated CD (Session 11), Kubernetes and AWS container labs later.

## Decision

| Piece | Choice | Why |
|---|---|---|
| API host | **Render** Web Service → Docker (`packages/server/Dockerfile`), Free plan, Singapore, health check `/healthz`; auto-deploys `main` | Fastest $0 public HTTPS Docker host from this repo; free instance sleeps after 15 min idle (~30–60 s wake) |
| Database | **Neon** Free Postgres (`neondb`, us-east-1), pooled `DATABASE_URL` for runtime, direct `DIRECT_URL` for migrations | Free, never expires, branches; migrations run as a separate `prisma migrate deploy` step, never on container start |
| Web host | **Vercel** Hobby project `nightcli-web` → https://nightcli-web.vercel.app, Git integration on `main`, Root Directory `packages/web` | Native Next.js hosting, zero config for App Router/Clerk; private preview URLs per PR |
| Web build | `packages/web/vercel.json`: `cd ../.. && DATABASE_URL=…dummy bunx bun@1.5.0 install --frozen-lockfile`, then `bun run build` | Vercel's container ships Bun 1.3.14, which rejects the Bun 1.5.0 lockfile under `--frozen-lockfile`; dummy `DATABASE_URL` only lets the server workspace's `prisma generate` postinstall run |
| Browser → API | The browser calls `https://nightcli-api-niraj.onrender.com` directly with the Clerk session token. Render sets `CORS_ORIGIN=https://nightcli-web.vercel.app`; preflight allows `Authorization`, `Content-Type`, `X-Request-Id` | Keeps one API for CLI + web, no BFF; CORS is an allowlist for browsers, not a security boundary — auth, ownership and rate limits protect the API |
| Auth | **Clerk development instance** for both CLI (OAuth + PKCE) and web (session token) | Same account in CLI and dashboard; dev instance has a 100-user cap and "Development mode" badge (a production instance would add the Vercel domain) |
| Billing | **Polar sandbox only** (`POLAR_SERVER=sandbox`): 1,000 test credits for a $20 test charge, test card `4242 4242 4242 4242` | Full checkout + portal flow with no real money; credits are usage units (~$0.01 model-cost peg), not cash |
| AI keys | Only free-tier **Gemini + Groq** keys on Render | No paid provider keys on a public demo; OpenAI/Anthropic stay local-only |
| Secrets | Server secrets only in Render env (and local `.env`); web secrets only in Vercel env (and `packages/web/.env.local`); nothing in Git | `.env*` ignored; `CLERK_SECRET_KEY` on Vercel is server-only |
| Later CD (Session 11) | `deploy.yml`: build/push the server image to GHCR by commit SHA, Trivy scan, then Render deploy hook; add gitleaks / `bun audit` / Dependabot / post-deploy `/healthz` poll | Makes CI the only quality gate; the same image is reused for k8s and ECS labs |

## Consequences

- **Positive:** $0 stack on real managed services; PR → CI → auto-deploy on `main`; simple rollbacks (Render rollback, Vercel instant rollback); the same Docker image can be pushed to GHCR for Kubernetes/AWS later.
- **Negative:** the API sleeps when idle, so the first request can take ~30–60 s; redirect/dashboard fetches right after a cold start show skeletons (SWR retry/refresh helps).
- **Negative:** rate limits are in-memory on a single Render instance; horizontal scaling would need Redis/Postgres-backed counters.
- **Negative:** Vercel Hobby is for personal, non-commercial projects; preview deployments need their own `CORS_ORIGIN` entry if API calls from previews are required.
- **Negative:** Clerk dev instance limits (100 users, dev keys) and Polar sandbox credits have no cash value.
- **Verified live 25 Dec 2026:** Sign up on Vercel → dashboard calls Render with a session token → sandbox checkout adds 1,000 credits → chat saves 1 credit (balance 999) → Sessions list shows `creditsUsed: 1` → transcript shows model/mode/credits/duration/tokens; preflight `204` for the Vercel origin and no `Access-Control-Allow-Origin` for an unknown origin; `/healthz` and `/readyz` `200`; unauthenticated `/dashboard` `307` → `/sign-in`; `/preview` `404`.

## Alternatives considered

- **Fly.io / Railway** for the API: more setup or paid plans after trial.
- **Render Postgres** instead of Neon: the free instance expires after 30 days; Neon never expires and supports branching/restore.
- **Vercel-only full-stack** (rewrite the Hono API as Next.js route handlers): loses the existing API/Docker image and the k8s/AWS reuse story.
- **Cloudflare Workers**: Bun + Prisma compatibility friction for little gain.
- **Self-hosted VPS**: cheapest flexibility, but ops burden and no managed TLS/health/rollback for a portfolio demo.
