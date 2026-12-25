# NightCLI API image.
# Build from the repo root:  docker build -f packages/server/Dockerfile -t nightcli-api .

# ---------- Build stage ----------
# Installs workspace dependencies, generates the Prisma client, then bundles the
# Hono server into one JS file (packages/server/dist/index.js).
FROM oven/bun:1.5.0-alpine AS builder
WORKDIR /app

# Manifests first, so the dependency layer is cached when only source changes.
COPY package.json bun.lock ./
COPY packages/cli/package.json packages/cli/package.json
COPY packages/server/package.json packages/server/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/web/package.json packages/web/package.json

# --ignore-scripts: the server postinstall runs `prisma generate`, which needs the
# Prisma schema copied below. We run it explicitly after COPY.
RUN bun install --frozen-lockfile --ignore-scripts

COPY tsconfig.base.json ./
COPY packages/server/src packages/server/src
COPY packages/server/tsconfig.json packages/server/tsconfig.json
COPY packages/shared/src packages/shared/src
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
COPY packages/database/src packages/database/src
COPY packages/database/prisma packages/database/prisma
COPY packages/database/prisma.config.ts packages/database/prisma.config.ts
COPY packages/database/tsconfig.json packages/database/tsconfig.json

# prisma.config.ts loads env("DATABASE_URL") when the config file is read.
# `prisma generate` only writes client code; it never connects to this URL.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN bun run --cwd packages/database db:generate \
  && bun run --cwd packages/server build

# ---------- Runtime stage ----------
# Only Bun + the bundled JS file: no node_modules, no source, no .env.
FROM oven/bun:1.5.0-alpine AS runner
WORKDIR /app

# Apply Alpine security updates at build time (the CI Trivy gate blocks HIGH/CRITICAL),
# then run as a non-root user (principle of least privilege).
RUN apk upgrade --no-cache \
  && addgroup -S app && adduser -S app -G app

COPY --from=builder --chown=app:app /app/packages/server/dist/index.js ./index.js

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
USER app

# Docker checks this every 30s; Render uses its own HTTP health check on /healthz.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1

CMD ["bun", "index.js"]
