import { describe, expect, test } from "bun:test";
import { createReadinessProbe } from "./readiness";

describe("createReadinessProbe", () => {
  test("caches a healthy result for the TTL, then checks again", async () => {
    let now = 1_000;
    let checks = 0;
    const probe = createReadinessProbe(
      async () => {
        checks += 1;
      },
      { ttlMs: 10_000, now: () => now },
    );

    expect(await probe.run()).toEqual({ ok: true });
    now = 5_000;
    expect(await probe.run()).toEqual({ ok: true });
    expect(checks).toBe(1);

    now = 11_001;
    expect(await probe.run()).toEqual({ ok: true });
    expect(checks).toBe(2);
  });

  test("caches a failure for the TTL, and reset() forces a fresh check", async () => {
    let failing = true;
    let checks = 0;
    const probe = createReadinessProbe(async () => {
      checks += 1;
      if (failing) throw new Error("db down");
    });

    const first = await probe.run();
    expect(first.ok).toBe(false);
    expect(first.error).toBeInstanceOf(Error);

    failing = false;
    const second = await probe.run();
    expect(second.ok).toBe(false); // cached failure
    expect(checks).toBe(1);

    probe.reset();
    expect(await probe.run()).toEqual({ ok: true });
    expect(checks).toBe(2);
  });
});
