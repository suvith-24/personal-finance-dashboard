/**
 * Minimal fixed-window rate limiter used to slow down credential stuffing.
 *
 * State is kept in memory, which is appropriate for a single server instance.
 * In a multi-instance or serverless deployment, back this with a shared store
 * (e.g. Redis) behind the same interface.
 */
export type RateLimiter = {
  /** Records an attempt and reports whether it is allowed. */
  consume(key: string, now?: number): { allowed: boolean; retryAfterMs: number };
  reset(key: string): void;
};

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 10_000,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();

  return {
    consume(key, now = Date.now()) {
      const current = windows.get(key);
      if (!current || current.resetAt <= now) {
        if (windows.size >= maxKeys) {
          // Drop expired entries first; if still full, evict the oldest key.
          for (const [storedKey, entry] of windows) {
            if (entry.resetAt <= now) windows.delete(storedKey);
          }
          if (windows.size >= maxKeys) {
            const oldest = windows.keys().next().value;
            if (oldest !== undefined) windows.delete(oldest);
          }
        }
        windows.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, retryAfterMs: 0 };
      }
      current.count += 1;
      if (current.count > limit) {
        return { allowed: false, retryAfterMs: current.resetAt - now };
      }
      return { allowed: true, retryAfterMs: 0 };
    },
    reset(key) {
      windows.delete(key);
    },
  };
}
