/**
 * Trigger.dev v4 tasks. Each task is a thin wrapper around a job handler (src/server/jobs/handlers.ts),
 * so the exact same code runs inline in local dev and in Trigger.dev workers in production.
 *
 * Queueing model: every run is triggered with `concurrencyKey = organizationId` and tasks declare
 * `concurrency.perKey`, i.e. one queue per brand. Outbound TikTok throughput is limited separately by
 * the Postgres token bucket (Trigger.dev limits concurrency, not request rate).
 */
import { schedules, task, tasks } from "@trigger.dev/sdk";
import type { JobPayloads } from "@/server/jobs";
import { runJob } from "@/server/jobs/handlers";

const tiktokRetry = { maxAttempts: 6, factor: 2, minTimeoutInMs: 5_000, maxTimeoutInMs: 120_000, randomize: true };
const aiRetry = { maxAttempts: 4, factor: 2, minTimeoutInMs: 3_000, maxTimeoutInMs: 60_000, randomize: true };

export const syncCatalogTask = task({
  id: "sync-catalog",
  concurrency: { perKey: 1 },
  retry: tiktokRetry,
  run: (p: JobPayloads["sync-catalog"]) => runJob("sync-catalog", p),
});

export const scoreCreatorsTask = task({
  id: "score-creators",
  concurrency: { perKey: 2 },
  retry: aiRetry,
  run: (p: JobPayloads["score-creators"]) => runJob("score-creators", p),
});

export const pollScoringBatchTask = task({
  id: "poll-scoring-batch",
  concurrency: { perKey: 1 },
  retry: aiRetry,
  run: async (p: JobPayloads["poll-scoring-batch"]) => {
    const done = await runJob("poll-scoring-batch", p);
    if (!done) {
      // Batches usually end within the hour: poll again in 2 minutes.
      await tasks.trigger("poll-scoring-batch", p, { delay: "2m", concurrencyKey: p.orgId });
    }
    return { done };
  },
});

export const generateCampaignMessagesTask = task({
  id: "generate-campaign-messages",
  concurrency: { perKey: 1 },
  retry: aiRetry,
  run: (p: JobPayloads["generate-campaign-messages"]) => runJob("generate-campaign-messages", p),
});

export const sendCampaignTask = task({
  id: "send-campaign",
  concurrency: { perKey: 1 },
  retry: tiktokRetry,
  run: (p: JobPayloads["send-campaign"]) => runJob("send-campaign", p),
});

export const syncShopTask = task({
  id: "sync-shop",
  concurrency: { perKey: 1 },
  retry: tiktokRetry,
  run: (p: JobPayloads["sync-shop"]) => runJob("sync-shop", p),
});

export const runFollowUpsTask = task({
  id: "run-follow-ups",
  concurrency: { perKey: 1 },
  retry: tiktokRetry,
  run: (p: JobPayloads["run-follow-ups"]) => runJob("run-follow-ups", p),
});

export const weeklyRecommendationsTask = task({
  id: "weekly-recommendations",
  concurrency: { perKey: 1 },
  retry: aiRetry,
  run: (p: JobPayloads["weekly-recommendations"]) => runJob("weekly-recommendations", p),
});

// ─── Schedules ──────────────────────────────────────────────────────────────

async function activeOrgIds() {
  const { listOrgIdsWithActiveShop } = await import("@/server/services/settings");
  return listOrgIdsWithActiveShop();
}

/** Every hour: sync collaborations + orders, then due follow-ups, for every brand. */
export const hourlySync = schedules.task({
  id: "hourly-sync",
  cron: "17 * * * *",
  run: async () => {
    const orgIds = await activeOrgIds();
    for (const orgId of orgIds) {
      await tasks.trigger("sync-shop", { orgId }, { concurrencyKey: orgId });
      await tasks.trigger("run-follow-ups", { orgId }, { concurrencyKey: orgId, delay: "5m" });
    }
    return { orgs: orgIds.length };
  },
});

/** Every Monday 07:00 Paris: AI recommendations + e-mail report. */
export const weeklyReport = schedules.task({
  id: "weekly-report",
  cron: { pattern: "0 7 * * 1", timezone: "Europe/Paris" },
  run: async (_p, { ctx }) => {
    const orgIds = await activeOrgIds();
    for (const orgId of orgIds) {
      await tasks.trigger("weekly-recommendations", { orgId, sendEmail: true }, { concurrencyKey: orgId, idempotencyKey: `weekly-${orgId}-${ctx.run.id}` });
    }
    return { orgs: orgIds.length };
  },
});

/** Every night: GDPR purge of creators never engaged and stale for 90 days. */
export const gdprPurge = schedules.task({
  id: "gdpr-purge",
  cron: "41 3 * * *",
  run: async () => {
    const { purgeStaleCreators } = await import("@/server/services/gdpr");
    return { deleted: await purgeStaleCreators() };
  },
});
