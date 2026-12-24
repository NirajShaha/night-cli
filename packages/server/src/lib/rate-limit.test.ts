import { describe, expect, test } from "bun:test";
import { DailyCap, SlidingWindowLimiter } from "./rate-limit";

describe("SlidingWindowLimiter", () => {
  test("allows up to the limit inside the window, then blocks with retryAfter", () => {
    const limiter = new SlidingWindowLimiter(3, 60_000);
    const t0 = 1_000_000;

    expect(limiter.consume("user_1", t0).allowed).toBe(true);
    expect(limiter.consume("user_1", t0 + 1_000).allowed).toBe(true);
    expect(limiter.consume("user_1", t0 + 2_000).allowed).toBe(true);

    const blocked = limiter.consume("user_1", t0 + 3_000);
    expect(blocked.allowed).toBe(false);
    // oldest hit at t0 leaves the window at t0 + 60_000; now is t0 + 3_000 → 57 s left
    expect(blocked.retryAfterSeconds).toBe(57);
  });

  test("frees capacity once the oldest hit leaves the window", () => {
    const limiter = new SlidingWindowLimiter(2, 1_000);
    expect(limiter.consume("k", 0).allowed).toBe(true);
    expect(limiter.consume("k", 100).allowed).toBe(true);
    expect(limiter.consume("k", 500).allowed).toBe(false);
    // at 1_001 the hit at 0 has expired; the one at 100 is still inside
    expect(limiter.consume("k", 1_001).allowed).toBe(true);
  });

  test("keys are independent", () => {
    const limiter = new SlidingWindowLimiter(1, 60_000);
    expect(limiter.consume("user_1", 1_000).allowed).toBe(true);
    expect(limiter.consume("user_1", 1_001).allowed).toBe(false);
    expect(limiter.consume("user_2", 1_002).allowed).toBe(true);
  });

  test("reset clears all counters", () => {
    const limiter = new SlidingWindowLimiter(1, 60_000);
    expect(limiter.consume("user_1", 1_000).allowed).toBe(true);
    expect(limiter.consume("user_1", 1_001).allowed).toBe(false);
    limiter.reset();
    expect(limiter.consume("user_1", 1_002).allowed).toBe(true);
  });
});

describe("DailyCap", () => {
  test("allows up to the limit per key per UTC day, then blocks until next UTC midnight", () => {
    const cap = new DailyCap(2);
    const day = Date.UTC(2026, 11, 24, 10, 0, 0);

    expect(cap.consume("user_1", day).allowed).toBe(true);
    expect(cap.consume("user_1", day + 60_000).allowed).toBe(true);

    const blocked = cap.consume("user_1", day + 120_000);
    expect(blocked.allowed).toBe(false);

    const nextMidnight = Date.UTC(2026, 11, 25, 0, 0, 0);
    expect(blocked.retryAfterSeconds).toBe(
      Math.ceil((nextMidnight - (day + 120_000)) / 1000),
    );

    // New UTC day → fresh allowance.
    expect(cap.consume("user_1", nextMidnight).allowed).toBe(true);
  });

  test("keys are independent (per-user vs global)", () => {
    const cap = new DailyCap(1);
    expect(cap.consume("user_1", 10_000).allowed).toBe(true);
    expect(cap.consume("user_1", 10_001).allowed).toBe(false);
    expect(cap.consume("global", 10_002).allowed).toBe(true);
  });

  test("reset clears counters for the same day", () => {
    const cap = new DailyCap(1);
    expect(cap.consume("user_1", 10_000).allowed).toBe(true);
    expect(cap.consume("user_1", 10_001).allowed).toBe(false);
    cap.reset();
    expect(cap.consume("user_1", 10_002).allowed).toBe(true);
  });
});
