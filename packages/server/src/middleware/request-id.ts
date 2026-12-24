import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";

// Accept client-supplied ids only when they are short and URL/header-safe.
// Everything else is replaced with a fresh UUID so logs cannot be forged.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export function getOrCreateRequestId(incoming: string | undefined, generate: () => string) {
  if (incoming && REQUEST_ID_PATTERN.test(incoming)) {
    return incoming;
  }
  return generate();
}

export const requestIdMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const requestId = getOrCreateRequestId(c.req.header("x-request-id"), () => crypto.randomUUID());
  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);
  await next();
});
