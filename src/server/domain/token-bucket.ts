/** Pure token bucket maths. Persistence lives in src/server/tiktok/rate-limiter.ts. */
export interface BucketState {
  tokens: number;
  updatedAtMs: number;
}

export interface BucketConfig {
  /** Tokens added per second */
  ratePerSec: number;
  /** Maximum burst */
  capacity: number;
}

export function refill(state: BucketState, nowMs: number, cfg: BucketConfig): BucketState {
  const elapsed = Math.max(0, nowMs - state.updatedAtMs) / 1000;
  return { tokens: Math.min(cfg.capacity, state.tokens + elapsed * cfg.ratePerSec), updatedAtMs: Math.max(nowMs, state.updatedAtMs) };
}

export interface ConsumeResult {
  allowed: boolean;
  state: BucketState;
  /** If not allowed: how long to wait before `cost` tokens are available. */
  waitMs: number;
}

export function tryConsume(state: BucketState | null, cost: number, nowMs: number, cfg: BucketConfig): ConsumeResult {
  if (cost > cfg.capacity) throw new Error(`Cost ${cost} exceeds bucket capacity ${cfg.capacity}`);
  const current = refill(state ?? { tokens: cfg.capacity, updatedAtMs: nowMs }, nowMs, cfg);
  if (current.tokens >= cost) {
    return { allowed: true, state: { ...current, tokens: current.tokens - cost }, waitMs: 0 };
  }
  const missing = cost - current.tokens;
  return { allowed: false, state: current, waitMs: Math.ceil((missing / cfg.ratePerSec) * 1000) };
}
