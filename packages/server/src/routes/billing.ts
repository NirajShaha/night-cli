import { Hono } from "hono";
import { env } from "../config";
import { parseCorsOrigins } from "../env";
import type { AuthenticatedEnv } from "../middleware/require-auth";
import {
  createCheckoutUrl,
  createCustomerPortalUrl,
  getAvailableCreditsBalance,
} from "../lib/polar";
import { log, serializeError } from "../lib/logger";
import { captureException } from "../lib/sentry";
import {
  balanceRateLimit,
  checkoutRateLimit,
  portalRateLimit,
} from "../middleware/rate-limit";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function successPageHtml(dashboardUrl: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Payment complete · NightCLI</title>
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #0b0b0f; color: #f4f4f5; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
      .card { width: 100%; max-width: 420px; padding: 36px 28px; text-align: center; border: 1px solid rgba(255,255,255,.1); border-radius: 20px; background: radial-gradient(120% 80% at 50% 0%, rgba(139,92,246,.22), transparent 60%), #111116; box-shadow: 0 24px 60px -20px rgba(0,0,0,.7); }
      .badge { display: inline-flex; width: 44px; height: 44px; align-items: center; justify-content: center; border-radius: 12px; background: linear-gradient(135deg, #8b5cf6, #6366f1 55%, #0ea5e9); font-size: 18px; font-weight: 700; color: #fff; }
      h1 { margin: 20px 0 8px; font-size: 22px; letter-spacing: -0.02em; }
      p { margin: 0; color: #a1a1aa; font-size: 14px; line-height: 1.6; }
      .btn { display: inline-block; margin-top: 24px; padding: 10px 18px; border-radius: 10px; background: #fafafa; color: #09090b; font-size: 13px; font-weight: 600; text-decoration: none; }
      .btn:hover { background: #e4e4e7; }
      .hint { margin-top: 14px; font-size: 12px; color: #71717a; }
    </style>
  </head>
  <body>
    <main class="card">
      <span class="badge" aria-hidden="true">&gt;_</span>
      <h1>Payment complete</h1>
      <p>Polar is adding the credits to your account. They show up in your dashboard as soon as the payment is finalized.</p>
      <a class="btn" href="${escapeHtml(dashboardUrl)}">Back to NightCLI dashboard</a>
      <p class="hint">Using the CLI? Close this tab and return to your terminal.</p>
    </main>
  </body>
</html>`;
}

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
      captureException(error, {
        requestId: c.get("requestId"),
        userId,
        tags: { area: "polar_balance" },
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
  .get("/success", (c) => {
    const webOrigin = parseCorsOrigins(env.CORS_ORIGIN)[0];

    if (!webOrigin) {
      return c.text("Done. You can close this tab and return to Nightcli.");
    }

    return c.html(
      successPageHtml(`${webOrigin.replace(/\/$/, "")}/dashboard/billing`),
    );
  });

export default app;
