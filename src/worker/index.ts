/**
 * Standalone worker for deployments WITHOUT Trigger.dev (or local dev): runs the same schedules
 * in-process. With TRIGGER_SECRET_KEY set, prefer Trigger.dev (`pnpm trigger:deploy`).
 */
import "dotenv/config";
import { and, inArray, lt } from "drizzle-orm";
import { db } from "@/server/db/client";
import { aiBatch } from "@/server/db/schema";
import { weekOf } from "@/server/domain/week";
import { runJob } from "@/server/jobs/handlers";
import { logger } from "@/server/logger";
import { purgeStaleCreators } from "@/server/services/gdpr";
import { getDigest } from "@/server/services/recommendations";
import { listOrgIdsWithActiveShop } from "@/server/services/settings";

const MINUTE = 60_000;
const SYNC_EVERY = Number(process.env.WORKER_SYNC_MINUTES ?? 60) * MINUTE;
let stopping = false;

async function safe(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (err) {
    logger.error(`[worker] ${name} failed`, { err: err instanceof Error ? err.message : String(err) });
  }
}

async function syncAll() {
  for (const orgId of await listOrgIdsWithActiveShop()) {
    if (stopping) return;
    await safe(`sync ${orgId}`, () => runJob("sync-shop", { orgId }));
    await safe(`follow-ups ${orgId}`, () => runJob("run-follow-ups", { orgId }));
  }
}

async function pollBatches() {
  const pending = await db.select().from(aiBatch).where(and(inArray(aiBatch.status, ["submitted", "processing"]), lt(aiBatch.createdAt, new Date(Date.now() - MINUTE))));
  for (const b of pending) await safe(`batch ${b.id}`, () => runJob("poll-scoring-batch", { orgId: b.organizationId, aiBatchId: b.id }));
}

/** Monday after 07:00 Paris, once per brand and week (idempotent thanks to weekly_digest). */
async function weekly() {
  const now = new Date();
  const paris = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", hour12: false }).formatToParts(now);
  const day = paris.find((p) => p.type === "weekday")?.value;
  const hour = Number(paris.find((p) => p.type === "hour")?.value);
  if (day !== "Mon" || hour < 7) return;
  for (const orgId of await listOrgIdsWithActiveShop()) {
    const digest = await getDigest({ orgId }, weekOf(now));
    if (digest?.emailedAt) continue;
    await safe(`weekly ${orgId}`, () => runJob("weekly-recommendations", { orgId, sendEmail: true }));
  }
}

async function main() {
  logger.info(`[worker] started — sync every ${SYNC_EVERY / MINUTE} min`);
  let lastSync = 0;
  let lastPurge = 0;
  while (!stopping) {
    const now = Date.now();
    if (now - lastSync >= SYNC_EVERY) {
      lastSync = now;
      await safe("syncAll", syncAll);
    }
    await safe("pollBatches", pollBatches);
    await safe("weekly", weekly);
    if (now - lastPurge >= 24 * 60 * MINUTE) {
      lastPurge = now;
      await safe("purge", async () => logger.info(`[worker] purged ${await purgeStaleCreators()} stale creators`));
    }
    await new Promise((r) => setTimeout(r, MINUTE));
  }
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    logger.info(`[worker] ${sig} received, stopping after current step`);
    stopping = true;
    setTimeout(() => process.exit(0), 5_000).unref();
  });
}

void main();
