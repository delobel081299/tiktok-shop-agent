import { env } from "@/server/env";
import { logger } from "@/server/logger";

/** Background jobs. Same handlers run in Trigger.dev tasks (prod) or inline (local, no Trigger key). */
export interface JobPayloads {
  "sync-catalog": { orgId: string };
  "score-creators": { orgId: string; productId: string; creatorIds?: string[] };
  "poll-scoring-batch": { orgId: string; aiBatchId: string };
  "generate-campaign-messages": { orgId: string; campaignId: string };
  "send-campaign": { orgId: string; campaignId: string };
  "sync-shop": { orgId: string };
  "run-follow-ups": { orgId: string };
  "weekly-recommendations": { orgId: string; sendEmail?: boolean };
}
export type JobId = keyof JobPayloads;

export interface EnqueueOptions {
  delaySeconds?: number;
  idempotencyKey?: string;
}

export const useTrigger = () => Boolean(env().TRIGGER_SECRET_KEY);

export async function enqueue<K extends JobId>(id: K, payload: JobPayloads[K], opts: EnqueueOptions = {}): Promise<void> {
  if (useTrigger()) {
    const { tasks } = await import("@trigger.dev/sdk");
    await tasks.trigger(id, payload, {
      // One queue per brand: a big brand cannot starve the others.
      concurrencyKey: payload.orgId,
      delay: opts.delaySeconds ? `${opts.delaySeconds}s` : undefined,
      idempotencyKey: opts.idempotencyKey,
      tags: [`org_${payload.orgId}`],
    });
    return;
  }
  if (opts.delaySeconds) {
    // Inline mode cannot defer: delayed jobs (batch polling) are picked up by `pnpm worker` or the UI refresh.
    logger.debug(`[jobs] ${id} deferred to the worker loop`);
    return;
  }
  const { runJob } = await import("./handlers");
  await runJob(id, payload);
}
