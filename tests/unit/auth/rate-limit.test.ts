import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/server/auth/rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit within a window, then blocks", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000 });
    const results = [0, 1, 2, 3].map(() => limiter.consume("ip", 0).allowed);
    expect(results).toEqual([true, true, true, false]);
  });

  it("reports how long to wait", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    limiter.consume("ip", 0);
    expect(limiter.consume("ip", 250)).toEqual({ allowed: false, retryAfterMs: 750 });
  });

  it("starts a new window after it expires", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    limiter.consume("ip", 0);
    expect(limiter.consume("ip", 1000).allowed).toBe(true);
  });

  it("tracks keys independently and can reset one", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });
    limiter.consume("a", 0);
    expect(limiter.consume("b", 0).allowed).toBe(true);
    expect(limiter.consume("a", 0).allowed).toBe(false);
    limiter.reset("a");
    expect(limiter.consume("a", 0).allowed).toBe(true);
  });

  it("evicts old keys instead of growing without bound", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 2 });
    limiter.consume("a", 0);
    limiter.consume("b", 0);
    limiter.consume("c", 0); // evicts "a"
    expect(limiter.consume("a", 0).allowed).toBe(true);
  });
});
