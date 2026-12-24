export type LimitDecision = {
  allowed: boolean;
  retryAfterSeconds: number;
};

/**
 * Per-key sliding-window rate limiter (in-memory).
 * Used for short windows like "20 chat requests per minute".
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, now: number = Date.now()): LimitDecision {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

    if (recent.length >= this.limit) {
      const oldest = recent[0]!;
      this.hits.set(key, recent);
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)),
      };
    }

    recent.push(now);
    this.hits.set(key, recent);

    // Bound memory: drop keys whose timestamps have all expired.
    if (this.hits.size > 10_000) {
      for (const [entryKey, timestamps] of this.hits) {
        if (timestamps.every((timestamp) => timestamp <= cutoff)) this.hits.delete(entryKey);
      }
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset() {
    this.hits.clear();
  }
}

/**
 * Per-key daily counter that resets at UTC midnight.
 * Used for "100 chats per user per day" and the shared global daily budget.
 */
export class DailyCap {
  private counts = new Map<string, { day: string; count: number }>();

  constructor(private readonly limit: number) {}

  consume(key: string, now: number = Date.now()): LimitDecision {
    const date = new Date(now);
    const day = date.toISOString().slice(0, 10);
    const existing = this.counts.get(key);
    const entry = existing && existing.day === day ? existing : { day, count: 0 };

    if (entry.count >= this.limit) {
      const nextMidnightUtc = Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() + 1,
      );
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((nextMidnightUtc - now) / 1000)),
      };
    }

    entry.count += 1;
    this.counts.set(key, entry);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset() {
    this.counts.clear();
  }
}
