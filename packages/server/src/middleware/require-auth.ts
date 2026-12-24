import { createMiddleware } from "hono/factory";
import { authenticateOAuthRequest } from "../lib/auth";
import type { AppEnv } from "../types";

export type AuthenticatedEnv = AppEnv;

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  try {
    const auth = await authenticateOAuthRequest(c.req.raw);
    if (!auth) {
      return c.json({ error: "Unauthorized. Run /login to continue." }, 401);
    }

    c.set("userId", auth.userId);
    await next();
  } catch {
    return c.json({ error: "Unauthorized. Run /login to continue." }, 401);
  }
});
