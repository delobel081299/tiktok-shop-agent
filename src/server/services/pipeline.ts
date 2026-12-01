import { systemActor, track } from "@/server/analytics";
import { and, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { affiliateOrder, campaign, campaignProduct, collaboration, collaborationEvent, creator, organization, product } from "@/server/db/schema";
import { generateFollowUpMessage } from "@/server/ai/messages";
import {
  afterFollowUp,
  canTransition,
  decideFollowUp,
  MAIN_TRACK,
  transition,
  type CollaborationState,
  type FollowUpPolicy,
  type Stage,
} from "@/server/domain/pipeline";
import { logger } from "@/server/logger";
import { UnsupportedCapabilityError } from "@/server/tiktok";
import { assertCan, NotFoundError, orgWhere, UserError, type OrgContext, type OrgScope } from "./scope";
import { getActiveShop, markShopSynced, shopSession } from "./shops";

export type Collaboration = typeof collaboration.$inferSelect;
type Campaign = typeof campaign.$inferSelect;

const DAY = 86_400_000;
const ACTIVE_STAGES: Stage[] = ["invited", "accepted", "sample_sent", "video_posted", "generating_sales"];

export function policyOf(c: Pick<Campaign, "followUpAfterDays" | "maxFollowUps" | "offerFreeSample">): FollowUpPolicy {
  return { followUpAfterDays: c.followUpAfterDays, maxFollowUps: c.maxFollowUps, offerFreeSample: c.offerFreeSample };
}

function stateOf(c: Collaboration): CollaborationState {
  return {
    stage: c.stage,
    invitedAt: c.invitedAt,
    respondedAt: c.respondedAt,
    sampleSentAt: c.sampleSentAt,
    videoPostedAt: c.videoPostedAt,
    firstSaleAt: c.firstSaleAt,
    stoppedAt: c.stoppedAt,
    followUpCount: c.followUpCount,
    lastFollowUpAt: c.lastFollowUpAt,
    nextFollowUpAt: c.nextFollowUpAt,
  };
}

/** Moves a collaboration to a new stage (validated by the state machine) and records the event. */
export async function applyStage(
  scope: OrgScope,
  collab: Collaboration,
  to: Stage,
  at: Date,
  policy: FollowUpPolicy,
  meta: { actorUserId?: string; payload?: Record<string, unknown>; extra?: Partial<Collaboration> } = {},
): Promise<Collaboration> {
  const patch = transition(stateOf(collab), to, at, policy);
  const [updated] = await db
    .update(collaboration)
    .set({ ...patch, ...meta.extra })
    .where(orgWhere(collaboration, scope, eq(collaboration.id, collab.id)))
    .returning();
  await db.insert(collaborationEvent).values({
    organizationId: scope.orgId,
    collaborationId: collab.id,
    type: "stage_change",
    fromStage: collab.stage,
    toStage: to,
    payload: meta.payload ?? null,
    actorUserId: meta.actorUserId ?? null,
    createdAt: at,
  });
  if (collab.stage !== to && (to === "accepted" || to === "generating_sales")) {
    await track(to === "accepted" ? "collaboration_accepted" : "first_sale", meta.actorUserId ?? systemActor(scope.orgId), scope.orgId, {
      source: typeof meta.payload?.source === "string" ? meta.payload.source : "app",
    });
  }
  return updated!;
}

async function campaignOf(scope: OrgScope, campaignId: string): Promise<Campaign> {
  const [c] = await db.select().from(campaign).where(orgWhere(campaign, scope, eq(campaign.id, campaignId)));
  if (!c) throw new NotFoundError("Campagne");
  return c;
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export interface PipelineItem {
  id: string;
  stage: Stage;
  campaignId: string;
  campaignName: string;
  creatorId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  followerCount: number;
  commissionBps: number;
  score: number | null;
  gmvCents: number;
  ordersCount: number;
  commissionCents: number;
  invitedAt: Date | null;
  respondedAt: Date | null;
  sampleSentAt: Date | null;
  videoPostedAt: Date | null;
  videoUrl: string | null;
  lastSaleAt: Date | null;
  followUpCount: number;
  nextFollowUpAt: Date | null;
  affiliateLink: string | null;
  updatedAt: Date;
}

export async function listPipeline(scope: OrgScope, opts: { campaignId?: string | null; includeDraft?: boolean } = {}): Promise<PipelineItem[]> {
  const rows = await db
    .select({
      id: collaboration.id,
      stage: collaboration.stage,
      campaignId: collaboration.campaignId,
      campaignName: campaign.name,
      creatorId: collaboration.creatorId,
      handle: creator.handle,
      displayName: creator.displayName,
      avatarUrl: creator.avatarUrl,
      followerCount: creator.followerCount,
      commissionBps: collaboration.commissionBps,
      score: collaboration.score,
      gmvCents: collaboration.gmvCents,
      ordersCount: collaboration.ordersCount,
      commissionCents: collaboration.commissionCents,
      invitedAt: collaboration.invitedAt,
      respondedAt: collaboration.respondedAt,
      sampleSentAt: collaboration.sampleSentAt,
      videoPostedAt: collaboration.videoPostedAt,
      videoUrl: collaboration.videoUrl,
      lastSaleAt: collaboration.lastSaleAt,
      followUpCount: collaboration.followUpCount,
      nextFollowUpAt: collaboration.nextFollowUpAt,
      affiliateLink: collaboration.affiliateLink,
      updatedAt: collaboration.updatedAt,
    })
    .from(collaboration)
    .innerJoin(creator, and(eq(creator.id, collaboration.creatorId), eq(creator.organizationId, scope.orgId)))
    .innerJoin(campaign, and(eq(campaign.id, collaboration.campaignId), eq(campaign.organizationId, scope.orgId)))
    .where(
      orgWhere(
        collaboration,
        scope,
        opts.campaignId ? eq(collaboration.campaignId, opts.campaignId) : undefined,
        opts.includeDraft ? undefined : sql`${collaboration.stage} <> 'draft'`,
      ),
    )
    .orderBy(desc(collaboration.updatedAt));
  return rows;
}

export async function listEvents(scope: OrgScope, collaborationId: string) {
  return db
    .select()
    .from(collaborationEvent)
    .where(orgWhere(collaborationEvent, scope, eq(collaborationEvent.collaborationId, collaborationId)))
    .orderBy(desc(collaborationEvent.createdAt))
    .limit(50);
}

// ─── Manual actions ─────────────────────────────────────────────────────────

export async function moveCollaboration(ctx: OrgContext, collaborationId: string, to: Stage): Promise<void> {
  const [c] = await db.select().from(collaboration).where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
  if (!c) throw new NotFoundError("Collaboration");
  if (!canTransition(c.stage, to)) throw new UserError("Ce changement d’étape n’est pas possible.");
  const camp = await campaignOf(ctx, c.campaignId);
  await applyStage(ctx, c, to, new Date(), policyOf(camp), { actorUserId: ctx.userId, payload: { manual: true } });
}

export async function updateCommission(ctx: OrgContext, collaborationId: string, commissionBps: number): Promise<void> {
  assertCan(ctx, "campaign", "send");
  if (commissionBps < 100 || commissionBps > 8000) throw new UserError("La commission doit être comprise entre 1 % et 80 %.");
  const [c] = await db
    .select({ collab: collaboration, creatorExt: creator.externalId })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
  if (!c) throw new NotFoundError("Collaboration");
  if (c.collab.externalCollaborationId) {
    const { client, creds } = await shopSession(ctx);
    await client.updateCreatorCommission(creds, {
      externalCollaborationId: c.collab.externalCollaborationId,
      creatorExternalId: c.creatorExt,
      commissionBps,
    });
  }
  await db.update(collaboration).set({ commissionBps }).where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
  await db.insert(collaborationEvent).values({
    organizationId: ctx.orgId,
    collaborationId,
    type: "commission_change",
    payload: { from: c.collab.commissionBps, to: commissionBps },
    actorUserId: ctx.userId,
  });
}

/** Sends a follow-up right now (manual or from a recommendation). */
export async function sendFollowUpNow(ctx: OrgContext, collaborationId: string): Promise<{ delivered: boolean; message: string }> {
  const [c] = await db.select().from(collaboration).where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
  if (!c) throw new NotFoundError("Collaboration");
  const camp = await campaignOf(ctx, c.campaignId);
  const reason = c.stage === "invited" ? "no_response" : "no_video";
  const res = await deliverFollowUp(ctx, c, camp, reason, c.followUpCount + 1, ctx.userId);
  await db.update(collaboration).set(afterFollowUp(stateOf(c), policyOf(camp), new Date())).where(eq(collaboration.id, c.id));
  return res;
}

// ─── Sync with TikTok ───────────────────────────────────────────────────────

/** Full periodic sync for a brand: collaboration statuses then affiliate orders. */
export async function syncShop(scope: OrgScope): Promise<{ stageChanges: number; newOrders: number }> {
  const shop = await getActiveShop(scope);
  if (!shop) return { stageChanges: 0, newOrders: 0 };
  const stageChanges = await syncCollaborations(scope);
  const newOrders = await syncOrders(scope);
  await markShopSynced(scope, shop.id);
  return { stageChanges, newOrders };
}

export async function syncCollaborations(scope: OrgScope): Promise<number> {
  const { client, creds } = await shopSession(scope);
  const active = await db
    .select({ collab: collaboration, creatorExt: creator.externalId, camp: campaign })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .innerJoin(campaign, eq(campaign.id, collaboration.campaignId))
    .where(orgWhere(collaboration, scope, inArray(collaboration.stage, ["invited", "accepted", "sample_sent", "video_posted"]), isNotNull(collaboration.externalCollaborationId)));

  const byExternal = new Map<string, typeof active>();
  for (const row of active) {
    const k = row.collab.externalCollaborationId!;
    byExternal.set(k, [...(byExternal.get(k) ?? []), row]);
  }

  let changes = 0;
  for (const [externalId, rows] of byExternal) {
    const progress = await client.getCollaborationProgress(creds, externalId);
    const byCreator = new Map(progress.map((p) => [p.creatorExternalId, p]));
    for (const row of rows) {
      const p = byCreator.get(row.creatorExt);
      if (!p) continue;
      let current = row.collab;
      const policy = policyOf(row.camp);
      const steps: { to: Stage; at: Date; extra?: Partial<Collaboration> }[] = [];
      if (p.status === "declined") steps.push({ to: "declined", at: p.respondedAt ?? new Date() });
      else if (p.status === "expired") steps.push({ to: "expired", at: new Date() });
      else if (p.status === "accepted") {
        steps.push({ to: "accepted", at: p.respondedAt ?? new Date() });
        if (p.sampleShippedAt) steps.push({ to: "sample_sent", at: p.sampleShippedAt });
        if (p.videoPostedAt) steps.push({ to: "video_posted", at: p.videoPostedAt, extra: { videoUrl: p.videoUrl } });
      }
      for (const step of steps) {
        if (!canTransition(current.stage, step.to)) continue;
        const idx = (s: Stage) => (MAIN_TRACK as readonly string[]).indexOf(s);
        if (idx(step.to) >= 0 && idx(step.to) <= idx(current.stage)) continue;
        current = await applyStage(scope, current, step.to, step.at, policy, { payload: { source: "tiktok_sync" }, extra: step.extra });
        changes++;
      }
    }
  }
  return changes;
}

/** Pulls affiliate orders since the last sync and refreshes per-collaboration aggregates. */
export async function syncOrders(scope: OrgScope): Promise<number> {
  const { shop, client, creds } = await shopSession(scope);
  const since = shop.lastSyncedAt ? new Date(shop.lastSyncedAt.getTime() - 2 * DAY) : new Date(Date.now() - 90 * DAY);

  const orders = [];
  let cursor: string | null = null;
  do {
    const page = await client.searchAffiliateOrders(creds, { since, cursor, pageSize: 100 });
    orders.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  if (orders.length === 0) return 0;

  const creators = await db
    .select({ id: creator.id, ext: creator.externalId })
    .from(creator)
    .where(orgWhere(creator, scope, inArray(creator.externalId, [...new Set(orders.map((o) => o.creatorExternalId))])));
  const products = await db
    .select({ id: product.id, ext: product.externalId })
    .from(product)
    .where(orgWhere(product, scope, inArray(product.externalId, [...new Set(orders.map((o) => o.productExternalId))])));
  const creatorByExt = new Map(creators.map((c) => [c.ext, c.id]));
  const productByExt = new Map(products.map((p) => [p.ext, p.id]));

  // Attribute each order to the most recent non-draft collaboration of that creator that includes the product.
  const collabs = creators.length
    ? await db
        .select({ id: collaboration.id, creatorId: collaboration.creatorId, productId: campaignProduct.productId, invitedAt: collaboration.invitedAt })
        .from(collaboration)
        .innerJoin(campaignProduct, eq(campaignProduct.campaignId, collaboration.campaignId))
        .where(orgWhere(collaboration, scope, inArray(collaboration.creatorId, creators.map((c) => c.id)), sql`${collaboration.stage} <> 'draft'`))
        .orderBy(desc(collaboration.invitedAt))
    : [];
  const collabFor = (creatorId?: string, productId?: string) =>
    collabs.find((c) => c.creatorId === creatorId && c.productId === productId)?.id ?? collabs.find((c) => c.creatorId === creatorId)?.id ?? null;

  const rows = orders.map((o) => {
    const creatorId = creatorByExt.get(o.creatorExternalId);
    const productId = productByExt.get(o.productExternalId);
    return {
      organizationId: scope.orgId,
      externalOrderId: o.externalOrderId,
      creatorId: creatorId ?? null,
      productId: productId ?? null,
      collaborationId: collabFor(creatorId, productId),
      quantity: o.quantity,
      gmvCents: o.gmvCents,
      commissionCents: o.commissionCents,
      status: o.status,
      orderedAt: o.orderedAt,
    };
  });
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const res = await db
      .insert(affiliateOrder)
      .values(rows.slice(i, i + 500))
      .onConflictDoUpdate({
        target: [affiliateOrder.organizationId, affiliateOrder.externalOrderId],
        set: { status: sql`excluded.status`, collaborationId: sql`coalesce(${affiliateOrder.collaborationId}, excluded.collaboration_id)` },
      })
      .returning({ inserted: sql<boolean>`(xmax = 0)` });
    inserted += res.filter((r) => r.inserted).length;
  }

  const touched = [...new Set(rows.map((r) => r.collaborationId).filter((x): x is string => Boolean(x)))];
  await refreshCollaborationAggregates(scope, touched);
  return inserted;
}

export async function refreshCollaborationAggregates(scope: OrgScope, collaborationIds: string[]) {
  if (collaborationIds.length === 0) return;
  const agg = await db
    .select({
      id: affiliateOrder.collaborationId,
      gmv: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}) filter (where ${affiliateOrder.status} <> 'cancelled'), 0)::bigint`,
      orders: sql<number>`count(*) filter (where ${affiliateOrder.status} <> 'cancelled')::int`,
      commission: sql<number>`coalesce(sum(${affiliateOrder.commissionCents}) filter (where ${affiliateOrder.status} <> 'cancelled'), 0)::bigint`,
      first: sql<Date>`min(${affiliateOrder.orderedAt})`,
      last: sql<Date>`max(${affiliateOrder.orderedAt})`,
    })
    .from(affiliateOrder)
    .where(orgWhere(affiliateOrder, scope, inArray(affiliateOrder.collaborationId, collaborationIds)))
    .groupBy(affiliateOrder.collaborationId);

  const collabs = await db
    .select({ c: collaboration, camp: campaign })
    .from(collaboration)
    .innerJoin(campaign, eq(campaign.id, collaboration.campaignId))
    .where(orgWhere(collaboration, scope, inArray(collaboration.id, collaborationIds)));
  const byId = new Map(collabs.map((r) => [r.c.id, r]));

  for (const a of agg) {
    const row = byId.get(a.id!);
    if (!row) continue;
    const first = a.first ? new Date(a.first) : null;
    const last = a.last ? new Date(a.last) : null;
    await db
      .update(collaboration)
      .set({ gmvCents: Number(a.gmv), ordersCount: a.orders, commissionCents: Number(a.commission), firstSaleAt: first, lastSaleAt: last })
      .where(eq(collaboration.id, row.c.id));
    if (Number(a.gmv) > 0 && first && canTransition(row.c.stage, "generating_sales")) {
      await applyStage(scope, { ...row.c, firstSaleAt: first }, "generating_sales", first, policyOf(row.camp), { payload: { source: "orders_sync" } });
    }
  }
}

// ─── Automatic follow-ups ───────────────────────────────────────────────────

async function deliverFollowUp(
  scope: OrgScope,
  c: Collaboration,
  camp: Campaign,
  reason: "no_response" | "no_video",
  attempt: number,
  actorUserId?: string,
): Promise<{ delivered: boolean; message: string }> {
  const [info] = await db
    .select({ handle: creator.handle, name: creator.displayName, ext: creator.externalId, brand: organization.name })
    .from(creator)
    .innerJoin(organization, eq(organization.id, creator.organizationId))
    .where(orgWhere(creator, scope, eq(creator.id, c.creatorId)));
  const [firstProduct] = await db
    .select({ title: product.title })
    .from(campaignProduct)
    .innerJoin(product, eq(product.id, campaignProduct.productId))
    .where(orgWhere(campaignProduct, scope, eq(campaignProduct.campaignId, camp.id)))
    .limit(1);
  const msg = await generateFollowUpMessage({
    brandName: info?.brand ?? "La marque",
    tone: camp.tone,
    creatorName: info?.name.split(/[ |]/)[0] ?? info?.handle ?? "",
    productTitle: firstProduct?.title ?? "nos produits",
    commissionPercent: c.commissionBps / 100,
    reason,
    attempt,
  });

  let delivered = false;
  try {
    const { client, creds } = await shopSession(scope);
    await client.sendCreatorMessage(creds, info!.ext, msg.text);
    delivered = true;
  } catch (err) {
    if (!(err instanceof UnsupportedCapabilityError)) logger.warn("Follow-up delivery failed", { err: String(err) });
  }
  await db.insert(collaborationEvent).values({
    organizationId: scope.orgId,
    collaborationId: c.id,
    type: "follow_up",
    payload: { message: msg.text, attempt, reason, delivered, source: msg.source },
    actorUserId: actorUserId ?? null,
  });
  return { delivered, message: msg.text };
}

/** Runs every due follow-up for a brand. Safe to call repeatedly (idempotent per due date). */
export async function runFollowUps(scope: OrgScope, now: Date): Promise<{ followUps: number; reminders: number; expired: number }> {
  const due = await db
    .select({ c: collaboration, camp: campaign })
    .from(collaboration)
    .innerJoin(campaign, eq(campaign.id, collaboration.campaignId))
    .where(orgWhere(collaboration, scope, lte(collaboration.nextFollowUpAt, now), inArray(collaboration.stage, ACTIVE_STAGES)))
    .limit(200);

  const stats = { followUps: 0, reminders: 0, expired: 0 };
  for (const { c, camp } of due) {
    const policy = policyOf(camp);
    const action = decideFollowUp(stateOf(c), policy, now);
    if (action.type === "none") {
      // Stale schedule (e.g. policy changed): recompute.
      await db.update(collaboration).set({ nextFollowUpAt: null }).where(eq(collaboration.id, c.id));
      continue;
    }
    if (action.type === "expire") {
      await applyStage(scope, c, "expired", now, policy, { payload: { reason: "no_response_after_follow_ups" } });
      stats.expired++;
      continue;
    }
    if (action.type === "creator_follow_up") {
      await deliverFollowUp(scope, c, camp, action.reason, action.attempt);
      stats.followUps++;
    } else {
      await db.insert(collaborationEvent).values({
        organizationId: scope.orgId,
        collaborationId: c.id,
        type: "brand_reminder",
        payload: { reason: action.reason, message: "Pensez à expédier l’échantillon au créateur." },
      });
      stats.reminders++;
    }
    await db.update(collaboration).set(afterFollowUp(stateOf(c), policy, now)).where(eq(collaboration.id, c.id));
  }
  return stats;
}

/** Brand-facing to-do list: reminders and undelivered follow-ups from the last 14 days. */
export async function listBrandTasks(scope: OrgScope) {
  return db
    .select({ e: collaborationEvent, handle: creator.handle, stage: collaboration.stage })
    .from(collaborationEvent)
    .innerJoin(collaboration, eq(collaboration.id, collaborationEvent.collaborationId))
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .where(
      orgWhere(
        collaborationEvent,
        scope,
        sql`${collaborationEvent.createdAt} > now() - interval '14 days'`,
        sql`(${collaborationEvent.type} = 'brand_reminder' OR (${collaborationEvent.type} = 'follow_up' AND (${collaborationEvent.payload}->>'delivered')::boolean IS NOT TRUE))`,
        sql`${collaboration.stage} IN ('accepted','invited','sample_sent')`,
      ),
    )
    .orderBy(desc(collaborationEvent.createdAt))
    .limit(20);
}
