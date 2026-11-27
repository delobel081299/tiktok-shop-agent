import { describe, expect, it } from "vitest";
import { tryConsume } from "@/server/domain/token-bucket";

const cfg = { ratePerSec: 5, capacity: 10 };

describe("token bucket", () => {
  it("starts full and allows a burst up to capacity", () => {
    let state = null;
    for (let i = 0; i < 10; i++) {
      const r = tryConsume(state, 1, 0, cfg);
      expect(r.allowed).toBe(true);
      state = r.state;
    }
    const denied = tryConsume(state, 1, 0, cfg);
    expect(denied.allowed).toBe(false);
    expect(denied.waitMs).toBe(200); // 1 token at 5 tokens/s
  });

  it("refills over time without exceeding capacity", () => {
    const empty = { tokens: 0, updatedAtMs: 0 };
    expect(tryConsume(empty, 1, 199, cfg).allowed).toBe(false);
    expect(tryConsume(empty, 1, 200, cfg).allowed).toBe(true);
    const r = tryConsume(empty, 1, 60_000, cfg);
    expect(r.state.tokens).toBe(9);
  });

  it("never goes back in time on clock skew", () => {
    const r = tryConsume({ tokens: 0, updatedAtMs: 1_000 }, 1, 500, cfg);
    expect(r.allowed).toBe(false);
    expect(r.state.updatedAtMs).toBe(1_000);
  });

  it("rejects costs larger than the bucket", () => {
    expect(() => tryConsume(null, 11, 0, cfg)).toThrow();
  });
});
