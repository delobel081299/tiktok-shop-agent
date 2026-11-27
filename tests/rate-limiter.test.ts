import { afterAll, describe, expect, it } from "vitest";
import { closeDb } from "@/server/db/client";
import { acquireToken, RateLimitTimeoutError } from "@/server/tiktok/rate-limiter";

afterAll(closeDb);

describe("Postgres token bucket", () => {
  it("lets a burst through, then throttles to the configured rate across concurrent callers", async () => {
    const key = `test:${crypto.randomUUID()}`;
    const cfg = { ratePerSec: 20, capacity: 3 };
    const start = Date.now();
    await Promise.all(Array.from({ length: 7 }, () => acquireToken(key, cfg)));
    const elapsed = Date.now() - start;
    // 3 immediate + 4 more at 20/s ≈ 200 ms minimum
    expect(elapsed).toBeGreaterThanOrEqual(180);
    expect(elapsed).toBeLessThan(3_000);
  });

  it("gives up after maxWaitMs", async () => {
    const key = `test:${crypto.randomUUID()}`;
    const cfg = { ratePerSec: 0.1, capacity: 1 };
    await acquireToken(key, cfg);
    await expect(acquireToken(key, cfg, { maxWaitMs: 100 })).rejects.toBeInstanceOf(RateLimitTimeoutError);
  });
});
