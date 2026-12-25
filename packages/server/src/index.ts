import { env } from "./config";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { db } from "@nightcli/database/client";

import { parseCorsOrigins } from "./env";
import { log, serializeError } from "./lib/logger";
import { captureException, initSentry, isSentryEnabled } from "./lib/sentry";
import { createReadinessProbe } from "./lib/readiness";
import { requestIdMiddleware } from "./middleware/request-id";
import { requestLogger } from "./middleware/request-logger";
import { requireAuth } from "./middleware/require-auth";
import sessions from "./routes/sessions";
import chat from "./routes/chat";
import auth from "./routes/auth";
import billing from "./routes/billing";
import type { AppEnv } from "./types";

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const corsOrigins = parseCorsOrigins(env.CORS_ORIGIN);

// Cached for 10 s so public /readyz calls cannot hammer the database.
export const readinessProbe = createReadinessProbe(
  async () => {
    await db.$queryRaw`SELECT 1`;
  },
  { ttlMs: 10_000 },
);

export const app = new Hono<AppEnv>();

// Errors are reported to Sentry when SENTRY_DSN is set; without a DSN this
// call is a no-op, so local development and tests need no Sentry account.
initSentry(env);

// Order matters: every response gets an id and a log line, even errors.
app.use("*", requestIdMiddleware);
app.use("*", requestLogger);
app.use("*", secureHeaders());
app.use(
  "*",
  bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c) => c.json({ error: "Request body is too large" }, 413),
  }),
);

// Only needed when a browser app (the web dashboard) calls the API from
// another origin. The CLI sends no Origin header, so CORS is not required.
if (corsOrigins.length > 0) {
  app.use(
    "*",
    cors({
      origin: corsOrigins,
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposeHeaders: ["X-Request-Id"],
      maxAge: 600,
    }),
  );
}

// Liveness: the process is up and serving HTTP. No dependencies.
app.get("/healthz", (c) => c.json({ status: "ok" }));

// Deploy metadata: the commit SHA this instance runs. Render injects
// RENDER_GIT_COMMIT at build and runtime for Git-backed services; anything
// that is not a hex SHA is ignored.
app.get("/version", (c) => {
  const commit = process.env.RENDER_GIT_COMMIT?.trim();
  return c.json({
    commit: commit && /^[0-9a-f]{7,40}$/i.test(commit) ? commit : null,
    monitoring: { sentry: isSentryEnabled() },
  });
});

// Readiness: can we serve real traffic? For now that means the database answers.
app.get("/readyz", async (c) => {
  const result = await readinessProbe.run();
  if (!result.ok) {
    log("error", "readiness_failed", {
      requestId: c.get("requestId"),
      error: serializeError(result.error),
    });
    return c.json({ status: "error", checks: { database: "error" } }, 503);
  }
  return c.json({ status: "ok", checks: { database: "ok" } });
});

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json(
      {
        error: error.message || "Request failed",
      },
      error.status,
    );
  }

  log("error", "unhandled_error", {
    requestId: c.get("requestId"),
    error: serializeError(error),
  });
  captureException(error, {
    requestId: c.get("requestId"),
    extra: { method: c.req.method, path: c.req.path },
  });
  return c.json({ error: "Internal server error" }, 500);
});

app.use("/sessions/*", requireAuth);
app.use("/chat/*", requireAuth);
app.use("/billing/checkout", requireAuth);
app.use("/billing/portal", requireAuth);
app.use("/billing/balance", requireAuth);

const routes = app
  .route("/auth", auth)
  .route("/billing", billing)
  .route("/sessions", sessions)
  .route("/chat", chat);

export type AppType = typeof routes;
// idleTimeout must be high, otherwise LLM tool calls might not complete
export default { port: env.PORT, fetch: app.fetch, idleTimeout: 255 };
