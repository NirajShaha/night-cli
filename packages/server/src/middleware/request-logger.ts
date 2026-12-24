import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { log, serializeError } from "../lib/logger";
import type { AppEnv } from "../types";

/** Logs one JSON line per request: method, path, status, duration, request id. */
export const requestLogger = createMiddleware<AppEnv>(async (c, next) => {
  const startedAt = performance.now();
  let failure: unknown;

  try {
    await next();
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    const status = failure
      ? failure instanceof HTTPException
        ? failure.status
        : 500
      : c.res.status;
    const userId = c.get("userId") as string | undefined;

    log("info", "request", {
      requestId: c.get("requestId"),
      method: c.req.method,
      path: new URL(c.req.url).pathname,
      status,
      durationMs: Math.round(performance.now() - startedAt),
      ...(userId ? { userId } : {}),
      ...(failure ? { error: serializeError(failure) } : {}),
    });
  }
});
