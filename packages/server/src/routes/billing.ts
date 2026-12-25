import { Hono } from "hono";
import type { AuthenticatedEnv } from "../middleware/require-auth";
import {
  createCheckoutUrl,
  createCustomerPortalUrl,
  getAvailableCreditsBalance,
} from "../lib/polar";
import { log, serializeError } from "../lib/logger";
import {
  balanceRateLimit,
  checkoutRateLimit,
  portalRateLimit,
} from "../middleware/rate-limit";

const app = new Hono<AuthenticatedEnv>()
  .get("/balance", balanceRateLimit, async (c) => {
    const userId = c.get("userId");

    try {
      return c.json({ credits: await getAvailableCreditsBalance(userId) });
    } catch (error) {
      log("error", "balance_fetch_failed", {
        requestId: c.get("requestId"),
        userId,
        error: serializeError(error),
      });
      return c.json({ error: "Unable to fetch credits balance right now." }, 503);
    }
  })
  .post("/checkout", checkoutRateLimit, async (c) => {
    const userId = c.get("userId");

    return c.json({
      url: await createCheckoutUrl({
        customerExternalId: userId,
        requestUrl: c.req.url,
      }),
    });
  })
  .post("/portal", portalRateLimit, async (c) => {
    const userId = c.get("userId");

    return c.json({
      url: await createCustomerPortalUrl({
        customerExternalId: userId,
        requestUrl: c.req.url,
      }),
    });
  })
  .get("/success", (c) =>
    c.text("Done. You can close this tab and return to Nightcli."),
  );

export default app;
