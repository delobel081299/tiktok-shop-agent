import { logger } from "@/server/logger";
import type { JobId, JobPayloads } from "./index";

/** Job handlers — thin wrappers over services, shared by Trigger.dev tasks and the inline runner. */
export const handlers: { [K in JobId]: (p: JobPayloads[K]) => Promise<unknown> } = {
  "sync-catalog": async (p) => (await import("@/server/services/catalog")).syncCatalog(p),
  "score-creators": async (p) => (await import("@/server/services/scoring")).scoreCreatorsForProduct(p, p.productId, p.creatorIds),
  "poll-scoring-batch": async (p) => (await import("@/server/services/scoring")).pollScoringBatch(p, p.aiBatchId),
  "generate-campaign-messages": async (p) => (await import("@/server/services/campaigns")).generateCampaignMessages(p, p.campaignId),
  "send-campaign": async (p) => (await import("@/server/services/campaigns")).sendCampaignInvitations(p, p.campaignId),
  "sync-shop": async (p) => (await import("@/server/services/pipeline")).syncShop(p),
  "run-follow-ups": async (p) => (await import("@/server/services/pipeline")).runFollowUps(p, new Date()),
  "weekly-recommendations": async (p) => (await import("@/server/services/recommendations")).generateWeeklyRecommendations(p, new Date(), { sendEmail: p.sendEmail ?? true }),
};

export async function runJob<K extends JobId>(id: K, payload: JobPayloads[K]): Promise<unknown> {
  const started = Date.now();
  try {
    const out = await handlers[id](payload);
    logger.info(`[jobs] ${id} done in ${Date.now() - started} ms`, { orgId: payload.orgId });
    return out;
  } catch (err) {
    logger.error(`[jobs] ${id} failed`, { orgId: payload.orgId, err: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
