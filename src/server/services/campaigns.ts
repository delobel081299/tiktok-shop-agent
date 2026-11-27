import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { campaign, campaignProduct, collaboration, creator, creatorScore, organization, organizationSettings, product } from "@/server/db/schema";
import { generateInvitationMessages } from "@/server/ai/messages";
import { invitationPrompt } from "@/prompts";
import { enqueue } from "@/server/jobs";
import { logger } from "@/server/logger";
import { applyStage, policyOf } from "./pipeline";
import { assertCan, NotFoundError, orgWhere, UserError, type OrgContext, type OrgScope } from "./scope";
import { requireActiveShop, shopSession } from "./shops";

export type Campaign = typeof campaign.$inferSelect;

export const CampaignInput = z.object({
  name: z.string().trim().min(3, "Donnez un nom d’au moins 3 caractères").max(80),
  productIds: z.array(z.string()).min(1, "Choisissez au moins un produit").max(10),
  creatorIds: z.array(z.string()).min(1, "Sélectionnez au moins un créateur").max(500, "500 créateurs maximum par campagne"),
  commissionPercent: z.number().min(1, "1 % minimum").max(80, "80 % maximum"),
  brief: z.string().trim().max(1000).optional().nullable(),
  tone: z.enum(["chaleureux", "professionnel", "décontracté"]),
  offerFreeSample: z.boolean(),
  followUpAfterDays: z.number().int().min(1).max(14),
  maxFollowUps: z.number().int().min(0).max(5),
  endsAt: z.date().nullable().optional(),
});
export type CampaignInput = z.infer<typeof CampaignInput>;

/** Creates the campaign + one draft collaboration per creator, then queues AI message generation. */
export async function createCampaign(ctx: OrgContext, raw: CampaignInput): Promise<string> {
  assertCan(ctx, "campaign", "create");
  const input = CampaignInput.parse(raw);
  const shop = await requireActiveShop(ctx);
  const bps = Math.round(input.commissionPercent * 100);

  const products = await db.select({ id: product.id }).from(product).where(orgWhere(product, ctx, inArray(product.id, input.productIds)));
  if (products.length !== new Set(input.productIds).size) throw new NotFoundError("Produit");
  const creators = await db.select({ id: creator.id }).from(creator).where(orgWhere(creator, ctx, inArray(creator.id, input.creatorIds)));
  if (creators.length !== new Set(input.creatorIds).size) throw new NotFoundError("Créateur");

  const scores = await db
    .select({ creatorId: creatorScore.creatorId, score: creatorScore.score })
    .from(creatorScore)
    .where(orgWhere(creatorScore, ctx, eq(creatorScore.productId, input.productIds[0]!), inArray(creatorScore.creatorId, input.creatorIds)));
  const scoreBy = new Map(scores.map((s) => [s.creatorId, s.score]));

  const campaignId = await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(campaign)
      .values({
        organizationId: ctx.orgId,
        shopConnectionId: shop.id,
        name: input.name,
        brief: input.brief ?? null,
        tone: input.tone,
        commissionBps: bps,
        followUpAfterDays: input.followUpAfterDays,
        maxFollowUps: input.maxFollowUps,
        offerFreeSample: input.offerFreeSample,
        endsAt: input.endsAt ?? null,
        createdByUserId: ctx.userId,
        status: "draft",
      })
      .returning({ id: campaign.id });
    await tx.insert(campaignProduct).values(input.productIds.map((productId) => ({ organizationId: ctx.orgId, campaignId: c!.id, productId, commissionBps: bps })));
    await tx.insert(collaboration).values(
      input.creatorIds.map((creatorId) => ({
        organizationId: ctx.orgId,
        campaignId: c!.id,
        creatorId,
        commissionBps: bps,
        score: scoreBy.get(creatorId) ?? null,
        stage: "draft" as const,
        messageStatus: "pending" as const,
      })),
    );
    return c!.id;
  });

  await enqueue("generate-campaign-messages", { orgId: ctx.orgId, campaignId });
  return campaignId;
}

/** Writes a personalised invitation (AI) for every pending collaboration of the campaign. */
export async function generateCampaignMessages(scope: OrgScope, campaignId: string, onlyCollaborationIds?: string[]): Promise<number> {
  const camp = await getCampaign(scope, campaignId);
  const [brand] = await db
    .select({ name: organization.name, voice: organizationSettings.brandVoice, description: organizationSettings.brandDescription })
    .from(organization)
    .leftJoin(organizationSettings, eq(organizationSettings.organizationId, organization.id))
    .where(eq(organization.id, scope.orgId));
  const products = await db
    .select({ id: product.id, title: product.title, category: product.category })
    .from(campaignProduct)
    .innerJoin(product, eq(product.id, campaignProduct.productId))
    .where(orgWhere(campaignProduct, scope, eq(campaignProduct.campaignId, campaignId)));

  const rows = await db
    .select({ collab: collaboration, cr: creator, explanation: creatorScore.explanation })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .leftJoin(
      creatorScore,
      and(eq(creatorScore.creatorId, collaboration.creatorId), eq(creatorScore.productId, products[0]?.id ?? ""), eq(creatorScore.organizationId, scope.orgId)),
    )
    .where(
      orgWhere(
        collaboration,
        scope,
        eq(collaboration.campaignId, campaignId),
        eq(collaboration.stage, "draft"),
        onlyCollaborationIds ? inArray(collaboration.id, onlyCollaborationIds) : eq(collaboration.messageStatus, "pending"),
      ),
    );

  const inputs: invitationPrompt.Input[] = rows.map((r) => ({
    brand: { name: brand?.name ?? "La marque", voice: brand?.voice ?? null, description: brand?.description ?? null },
    campaign: { name: camp.name, brief: camp.brief, tone: camp.tone, commissionPercent: r.collab.commissionBps / 100, freeSample: camp.offerFreeSample },
    products: products.map((p) => ({ title: p.title, category: p.category })),
    creator: { handle: r.cr.handle, displayName: r.cr.displayName, bio: r.cr.bio, categories: r.cr.categories, keywords: r.cr.keywords },
    scoreExplanation: r.explanation,
  }));
  const messages = await generateInvitationMessages(inputs);
  for (const [i, r] of rows.entries()) {
    await db
      .update(collaboration)
      .set({ message: messages[i]!.text, messageStatus: "draft" })
      .where(orgWhere(collaboration, scope, eq(collaboration.id, r.collab.id)));
  }
  if (camp.status === "draft") await db.update(campaign).set({ status: "review" }).where(orgWhere(campaign, scope, eq(campaign.id, campaignId)));
  return rows.length;
}

export async function getCampaign(scope: OrgScope, campaignId: string): Promise<Campaign> {
  const [c] = await db.select().from(campaign).where(orgWhere(campaign, scope, eq(campaign.id, campaignId)));
  if (!c) throw new NotFoundError("Campagne");
  return c;
}

export interface CampaignSummary extends Campaign {
  creators: number;
  invited: number;
  accepted: number;
  gmvCents: number;
  productTitles: string[];
}

export async function listCampaigns(scope: OrgScope): Promise<CampaignSummary[]> {
  const camps = await db.select().from(campaign).where(orgWhere(campaign, scope)).orderBy(desc(campaign.createdAt));
  if (camps.length === 0) return [];
  const ids = camps.map((c) => c.id);
  const stats = await db
    .select({
      campaignId: collaboration.campaignId,
      creators: sql<number>`count(*)::int`,
      invited: sql<number>`count(*) filter (where ${collaboration.stage} <> 'draft')::int`,
      accepted: sql<number>`count(*) filter (where ${collaboration.stage} in ('accepted','sample_sent','video_posted','generating_sales'))::int`,
      gmv: sql<number>`coalesce(sum(${collaboration.gmvCents}),0)::bigint`,
    })
    .from(collaboration)
    .where(orgWhere(collaboration, scope, inArray(collaboration.campaignId, ids)))
    .groupBy(collaboration.campaignId);
  const prods = await db
    .select({ campaignId: campaignProduct.campaignId, title: product.title })
    .from(campaignProduct)
    .innerJoin(product, eq(product.id, campaignProduct.productId))
    .where(orgWhere(campaignProduct, scope, inArray(campaignProduct.campaignId, ids)));
  const s = new Map(stats.map((x) => [x.campaignId, x]));
  return camps.map((c) => ({
    ...c,
    creators: s.get(c.id)?.creators ?? 0,
    invited: s.get(c.id)?.invited ?? 0,
    accepted: s.get(c.id)?.accepted ?? 0,
    gmvCents: Number(s.get(c.id)?.gmv ?? 0),
    productTitles: prods.filter((p) => p.campaignId === c.id).map((p) => p.title),
  }));
}

export async function getCampaignDetail(scope: OrgScope, campaignId: string) {
  const camp = await getCampaign(scope, campaignId);
  const products = await db
    .select({ id: product.id, title: product.title, priceCents: product.priceCents, imageUrl: product.imageUrl, commissionBps: campaignProduct.commissionBps })
    .from(campaignProduct)
    .innerJoin(product, eq(product.id, campaignProduct.productId))
    .where(orgWhere(campaignProduct, scope, eq(campaignProduct.campaignId, campaignId)));
  const collabs = await db
    .select({
      id: collaboration.id,
      stage: collaboration.stage,
      message: collaboration.message,
      messageStatus: collaboration.messageStatus,
      commissionBps: collaboration.commissionBps,
      score: collaboration.score,
      notes: collaboration.notes,
      creatorId: creator.id,
      handle: creator.handle,
      displayName: creator.displayName,
      avatarUrl: creator.avatarUrl,
      followerCount: creator.followerCount,
      gmv30dCents: creator.gmv30dCents,
    })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .where(orgWhere(collaboration, scope, eq(collaboration.campaignId, campaignId)))
    .orderBy(sql`${collaboration.score} DESC NULLS LAST`, asc(creator.handle));
  return { campaign: camp, products, collaborations: collabs };
}

// ─── Review (brand validates before sending) ────────────────────────────────

async function assertEditable(scope: OrgScope, campaignId: string) {
  const c = await getCampaign(scope, campaignId);
  if (!["draft", "review"].includes(c.status)) throw new UserError("Cette campagne a déjà été envoyée.");
  return c;
}

export async function updateMessage(ctx: OrgContext, collaborationId: string, message: string) {
  assertCan(ctx, "campaign", "create");
  const text = message.trim();
  if (text.length < 20) throw new UserError("Le message est trop court.");
  if (text.length > 1000) throw new UserError("Le message est trop long (1 000 caractères maximum).");
  const [c] = await db.select().from(collaboration).where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
  if (!c) throw new NotFoundError("Invitation");
  await assertEditable(ctx, c.campaignId);
  await db.update(collaboration).set({ message: text, messageStatus: "approved" }).where(orgWhere(collaboration, ctx, eq(collaboration.id, collaborationId)));
}

export async function setMessageStatus(ctx: OrgContext, campaignId: string, collaborationIds: string[] | "all", status: "approved" | "rejected" | "draft") {
  assertCan(ctx, "campaign", "create");
  await assertEditable(ctx, campaignId);
  await db
    .update(collaboration)
    .set({ messageStatus: status })
    .where(
      orgWhere(
        collaboration,
        ctx,
        eq(collaboration.campaignId, campaignId),
        eq(collaboration.stage, "draft"),
        sql`${collaboration.message} IS NOT NULL`,
        collaborationIds === "all" ? undefined : inArray(collaboration.id, collaborationIds),
      ),
    );
}

export async function regenerateMessages(ctx: OrgContext, campaignId: string, collaborationIds: string[]) {
  assertCan(ctx, "campaign", "create");
  await assertEditable(ctx, campaignId);
  return generateCampaignMessages(ctx, campaignId, collaborationIds);
}

export async function removeCreators(ctx: OrgContext, campaignId: string, collaborationIds: string[]) {
  assertCan(ctx, "campaign", "create");
  await assertEditable(ctx, campaignId);
  await db.delete(collaboration).where(orgWhere(collaboration, ctx, eq(collaboration.campaignId, campaignId), inArray(collaboration.id, collaborationIds), eq(collaboration.stage, "draft")));
}

/** Brand clicks "Envoyer": only approved messages leave. */
export async function sendCampaign(ctx: OrgContext, campaignId: string): Promise<{ queued: number }> {
  assertCan(ctx, "campaign", "send");
  await assertEditable(ctx, campaignId);
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(collaboration)
    .where(orgWhere(collaboration, ctx, eq(collaboration.campaignId, campaignId), eq(collaboration.messageStatus, "approved"), eq(collaboration.stage, "draft")));
  if (!r?.n) throw new UserError("Validez au moins un message avant d’envoyer la campagne.");
  await db.update(campaign).set({ status: "sending" }).where(orgWhere(campaign, ctx, eq(campaign.id, campaignId)));
  await enqueue("send-campaign", { orgId: ctx.orgId, campaignId }, { idempotencyKey: `send-${campaignId}` });
  return { queued: r.n };
}

const INVITE_CHUNK = 50;

/** Job: creates target collaborations on TikTok (chunked, rate-limited by the client) and moves creators to "invited". */
export async function sendCampaignInvitations(scope: OrgScope, campaignId: string): Promise<{ invited: number; rejected: number }> {
  const camp = await getCampaign(scope, campaignId);
  if (camp.status !== "sending") return { invited: 0, rejected: 0 };
  const { client, creds } = await shopSession(scope);
  const products = await db
    .select({ ext: product.externalId, bps: campaignProduct.commissionBps })
    .from(campaignProduct)
    .innerJoin(product, eq(product.id, campaignProduct.productId))
    .where(orgWhere(campaignProduct, scope, eq(campaignProduct.campaignId, campaignId)));
  const rows = await db
    .select({ collab: collaboration, ext: creator.externalId })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .where(orgWhere(collaboration, scope, eq(collaboration.campaignId, campaignId), eq(collaboration.stage, "draft"), eq(collaboration.messageStatus, "approved")));

  let affiliateLink: string | null = null;
  try {
    if (products[0]) affiliateLink = await client.generateAffiliateLink(creds, products[0].ext);
  } catch (err) {
    logger.warn("Affiliate link generation failed", { err: String(err) });
  }

  let invited = 0;
  let rejected = 0;
  const policy = policyOf(camp);
  for (let i = 0; i < rows.length; i += INVITE_CHUNK) {
    const chunk = rows.slice(i, i + INVITE_CHUNK);
    const res = await client.createTargetCollaboration(creds, {
      name: `${camp.name}${rows.length > INVITE_CHUNK ? ` #${i / INVITE_CHUNK + 1}` : ""}`,
      message: chunk[0]!.collab.message ?? "",
      messagesByCreator: Object.fromEntries(chunk.map((r) => [r.ext, r.collab.message ?? ""])),
      endsAt: camp.endsAt,
      products: products.map((p) => ({ externalProductId: p.ext, commissionBps: p.bps })),
      creatorExternalIds: chunk.map((r) => r.ext),
      offerFreeSample: camp.offerFreeSample,
    });
    const invitationBy = new Map(res.invitations.map((x) => [x.creatorExternalId, x.externalInvitationId]));
    const rejectedBy = new Map(res.rejected.map((x) => [x.creatorExternalId, x.reason]));
    const now = new Date();
    for (const r of chunk) {
      const invId = invitationBy.get(r.ext);
      if (invId) {
        await applyStage(scope, r.collab, "invited", now, policy, {
          payload: { source: "campaign_send" },
          extra: { externalCollaborationId: res.externalCollaborationId, externalInvitationId: invId, messageStatus: "sent", affiliateLink },
        });
        invited++;
      } else {
        await applyStage(scope, r.collab, "stopped", now, policy, {
          payload: { source: "campaign_send", reason: rejectedBy.get(r.ext) ?? "Refusé par TikTok" },
          extra: { notes: `Invitation refusée par TikTok : ${rejectedBy.get(r.ext) ?? "raison inconnue"}` },
        });
        rejected++;
      }
    }
  }
  await db
    .update(campaign)
    .set({ status: "active", sentAt: new Date() })
    .where(orgWhere(campaign, scope, eq(campaign.id, campaignId)));
  return { invited, rejected };
}

export async function archiveCampaign(ctx: OrgContext, campaignId: string) {
  assertCan(ctx, "campaign", "delete");
  await getCampaign(ctx, campaignId);
  await db.update(campaign).set({ status: "archived" }).where(orgWhere(campaign, ctx, eq(campaign.id, campaignId)));
}

export async function deleteDraftCampaign(ctx: OrgContext, campaignId: string) {
  assertCan(ctx, "campaign", "delete");
  await assertEditable(ctx, campaignId);
  await db.delete(campaign).where(orgWhere(campaign, ctx, eq(campaign.id, campaignId)));
}
