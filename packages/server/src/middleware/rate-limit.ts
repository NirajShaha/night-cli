import { createMiddleware } from "hono/factory";
import { DailyCap, SlidingWindowLimiter } from "../lib/rate-limit";
import type { AppEnv } from "../types";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Tunable limits for the public demo (in-memory, single instance). */
export const LIMITS = {
  chatPerMinute: 20,
  chatDailyPerUser: 100,
  chatDailyGlobal: 300,
  sessionsCreatePerMinute: 20,
  checkoutPerHour: 3,
  portalPerMinute: 10,
  balancePerMinute: 60,
} as const;

type Limiter = { consume(key: string): { allowed: boolean; retryAfterSeconds: number } };

const windowLimiters: SlidingWindowLimiter[] = [];
const dailyCaps: DailyCap[] = [];

function sliding(limit: number, windowMs: number) {
  const limiter = new SlidingWindowLimiter(limit, windowMs);
  windowLimiters.push(limiter);
  return limiter;
}

function daily(limit: number) {
  const cap = new DailyCap(limit);
  dailyCaps.push(cap);
  return cap;
}

export const limiters = {
  chatPerMinute: sliding(LIMITS.chatPerMinute, MINUTE_MS),
  chatDailyPerUser: daily(LIMITS.chatDailyPerUser),
  chatDailyGlobal: daily(LIMITS.chatDailyGlobal),
  sessionsCreatePerMinute: sliding(LIMITS.sessionsCreatePerMinute, MINUTE_MS),
  checkoutPerHour: sliding(LIMITS.checkoutPerHour, HOUR_MS),
  portalPerMinute: sliding(LIMITS.portalPerMinute, MINUTE_MS),
  balancePerMinute: sliding(LIMITS.balancePerMinute, MINUTE_MS),
};

function enforce(
  limiter: Limiter,
  options: { key: (userId: string) => string; message?: string },
) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const decision = limiter.consume(options.key(c.get("userId")));

    if (!decision.allowed) {
      c.header("Retry-After", String(decision.retryAfterSeconds));
      return c.json(
        { error: options.message ?? "Too many requests. Please try again shortly." },
        429,
      );
    }

    await next();
  });
}

export const chatRateLimit = enforce(limiters.chatPerMinute, {
  key: (userId) => userId,
});

export const chatDailyUserLimit = enforce(limiters.chatDailyPerUser, {
  key: (userId) => userId,
  message: "Daily chat limit reached. Please try again tomorrow (UTC).",
});

export const chatDailyGlobalLimit = enforce(limiters.chatDailyGlobal, {
  key: () => "global",
  message: "The demo has reached its daily chat limit. Please try again tomorrow (UTC).",
});

export const sessionsCreateRateLimit = enforce(limiters.sessionsCreatePerMinute, {
  key: (userId) => userId,
});

export const checkoutRateLimit = enforce(limiters.checkoutPerHour, {
  key: (userId) => userId,
  message: "Too many checkout attempts. Please try again later.",
});

export const portalRateLimit = enforce(limiters.portalPerMinute, {
  key: (userId) => userId,
});

export const balanceRateLimit = enforce(limiters.balancePerMinute, {
  key: (userId) => userId,
});

/** Test helpers — never called in production. */
export function resetRateLimits() {
  for (const limiter of windowLimiters) limiter.reset();
  for (const cap of dailyCaps) cap.reset();
}

export function resetWindowRateLimits() {
  for (const limiter of windowLimiters) limiter.reset();
}
