import { and, eq, lt, notExists, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  affiliateOrder,
  campaign,
  campaignProduct,
  collaboration,
  collaborationEvent,
  creator,
  creatorScore,
  invitation,
  member,
  organization,
  organizationSettings,
  product,
  recommendation,
  session,
  shopConnection,
  user,
  weeklyDigest,
} from "@/server/db/schema";
import { deleteMockShop } from "@/server/tiktok/mock/client";
import { assertCan, orgWhere, type OrgContext } from "./scope";

/** GDPR export (art. 20): everything stored for this brand, as JSON. Secrets are never exported. */
export async function exportOrganizationData(ctx: OrgContext) {
  assertCan(ctx, "data", "export");
  const [org] = await db.select().from(organization).where(eq(organization.id, ctx.orgId));
  const members = await db
    .select({ role: member.role, joinedAt: member.createdAt, name: user.name, email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, ctx.orgId));
  const shops = await db
    .select({ id: shopConnection.id, provider: shopConnection.provider, shopName: shopConnection.shopName, region: shopConnection.region, status: shopConnection.status, createdAt: shopConnection.createdAt })
    .from(shopConnection)
    .where(orgWhere(shopConnection, ctx));
  return {
    exportedAt: new Date().toISOString(),
    organization: org,
    settings: (await db.select().from(organizationSettings).where(eq(organizationSettings.organizationId, ctx.orgId)))[0] ?? null,
    members,
    invitations: await db.select({ email: invitation.email, role: invitation.role, status: invitation.status, expiresAt: invitation.expiresAt }).from(invitation).where(eq(invitation.organizationId, ctx.orgId)),
    shops,
    products: await db.select().from(product).where(orgWhere(product, ctx)),
    creators: await db.select().from(creator).where(orgWhere(creator, ctx)),
    creatorScores: await db.select().from(creatorScore).where(orgWhere(creatorScore, ctx)),
    campaigns: await db.select().from(campaign).where(orgWhere(campaign, ctx)),
    campaignProducts: await db.select().from(campaignProduct).where(orgWhere(campaignProduct, ctx)),
    collaborations: await db.select().from(collaboration).where(orgWhere(collaboration, ctx)),
    collaborationEvents: await db.select().from(collaborationEvent).where(orgWhere(collaborationEvent, ctx)),
    affiliateOrders: await db.select().from(affiliateOrder).where(orgWhere(affiliateOrder, ctx)),
    recommendations: await db.select().from(recommendation).where(orgWhere(recommendation, ctx)),
    weeklyDigests: await db.select().from(weeklyDigest).where(orgWhere(weeklyDigest, ctx)),
  };
}

/** GDPR erasure (art. 17): deletes the brand and ALL its data (FK cascades). Owner only. Irreversible. */
export async function deleteOrganizationData(ctx: OrgContext, confirmName: string) {
  assertCan(ctx, "data", "delete");
  const [org] = await db.select().from(organization).where(eq(organization.id, ctx.orgId));
  if (!org || org.name.trim() !== confirmName.trim()) throw new Error("Le nom saisi ne correspond pas à la marque.");
  const shops = await db.select().from(shopConnection).where(orgWhere(shopConnection, ctx));
  // TODO(api-access): revoke the authorization on TikTok's side when an endpoint exists.
  await deleteMockShop(shops.filter((s) => s.provider === "mock").map((s) => s.externalShopId));
  await db.transaction(async (tx) => {
    await tx.update(session).set({ activeOrganizationId: null }).where(eq(session.activeOrganizationId, ctx.orgId));
    await tx.delete(organization).where(eq(organization.id, ctx.orgId)); // cascades to every tenant table
  });
}

/** Scheduled purge: creators never engaged by the brand and not refreshed for 90 days. */
export async function purgeStaleCreators(): Promise<number> {
  const res = await db
    .delete(creator)
    .where(
      and(
        lt(creator.lastFetchedAt, sql`now() - interval '90 days'`),
        notExists(db.select({ one: sql`1` }).from(collaboration).where(eq(collaboration.creatorId, creator.id))),
      ),
    )
    .returning({ id: creator.id });
  return res.length;
}

