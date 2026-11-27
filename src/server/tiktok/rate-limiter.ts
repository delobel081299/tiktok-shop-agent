import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { tryConsume, type BucketConfig } from "@/server/domain/token-bucket";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class RateLimitTimeoutError extends Error {
  constructor(key: string) {
    super(`Rate limiter timed out waiting for ${key}`);
    this.name = "RateLimitTimeoutError";
  }
}

/**
 * Token bucket persisted in Postgres so every process (web, Trigger.dev workers, standalone worker)
 * shares the same budget per key. The read-modify-write happens under a row lock.
 * Trigger.dev limits concurrency, not throughput — this limits throughput.
 */
export async function acquireToken(key: string, cfg: BucketConfig, opts: { cost?: number; maxWaitMs?: number } = {}): Promise<void> {
  const cost = opts.cost ?? 1;
  const deadline = Date.now() + (opts.maxWaitMs ?? 60_000);
  for (;;) {
    const waitMs = await db.transaction(async (tx) => {
      const now = Date.now();
      await tx.execute(
        sql`INSERT INTO rate_limit_bucket (key, tokens, updated_at_ms) VALUES (${key}, ${cfg.capacity}, ${now}) ON CONFLICT (key) DO NOTHING`,
      );
      const rows = await tx.execute<{ tokens: number; updated_at_ms: string | number }>(
        sql`SELECT tokens, updated_at_ms FROM rate_limit_bucket WHERE key = ${key} FOR UPDATE`,
      );
      const row = rows[0]!;
      const res = tryConsume({ tokens: Number(row.tokens), updatedAtMs: Number(row.updated_at_ms) }, cost, now, cfg);
      await tx.execute(
        sql`UPDATE rate_limit_bucket SET tokens = ${res.state.tokens}, updated_at_ms = ${res.state.updatedAtMs} WHERE key = ${key}`,
      );
      return res.allowed ? 0 : res.waitMs;
    });
    if (waitMs === 0) return;
    if (Date.now() + waitMs > deadline) throw new RateLimitTimeoutError(key);
    await sleep(waitMs + Math.floor(Math.random() * 50)); // jitter avoids thundering herds
  }
}
