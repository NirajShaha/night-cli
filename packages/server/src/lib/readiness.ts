export type ReadinessResult = { ok: boolean; error?: unknown };

/**
 * Caches the readiness check result briefly so public /readyz traffic cannot
 * hammer the database (on the free Neon plan, compute hours are limited).
 */
export function createReadinessProbe(
  check: () => Promise<unknown>,
  options: { ttlMs?: number; now?: () => number } = {},
) {
  const ttlMs = options.ttlMs ?? 10_000;
  const now = options.now ?? (() => Date.now());
  let cached: { ok: boolean; error?: unknown; expiresAt: number } | null = null;

  return {
    async run(): Promise<ReadinessResult> {
      if (cached && now() < cached.expiresAt) {
        return cached.ok ? { ok: true } : { ok: false, error: cached.error };
      }

      try {
        await check();
        cached = { ok: true, expiresAt: now() + ttlMs };
        return { ok: true };
      } catch (error) {
        cached = { ok: false, error, expiresAt: now() + ttlMs };
        return { ok: false, error };
      }
    },

    reset() {
      cached = null;
    },
  };
}
