/**
 * Multi-tenant isolation: brand A must NEVER read or modify brand B's data, through any service.
 * Runs the full flow (shop connection → catalog → discovery → scoring → campaign → pipeline →
 * orders → recommendations) for two brands on a real Postgres database, then attacks across tenants.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getTableColumns, getTableName, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { closeDb, db } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { member, organization, user } from "@/server/db/schema";
import type { OrgContext } from "@/server/services/scope";
import { NotFoundError } from "@/server/services/scope";
import { createOAuthState } from "@/server/services/oauth-state";
import { completeShopConnection } from "@/server/services/shops";
import { listProducts } from "@/server/services/catalog";
import { discoverCreators, listCreators } from "@/server/services/creators";
import { scoreCreatorsForProduct } from "@/server/services/scoring";
import { createCampaign, getCampaign, getCampaignDetail, listCampaigns, sendCampaign, setMessageStatus, updateMessage } from "@/server/services/campaigns";
import { listEvents, listPipeline, moveCollaboration, updateCommission } from "@/server/services/pipeline";
import { advanceSimulation } from "@/server/services/demo";
import { kpis, topCreators } from "@/server/services/analytics";
import { applyRecommendation, generateWeeklyRecommendations, listRecommendations } from "@/server/services/recommendations";
import { deleteOrganizationData, exportOrganizationData } from "@/server/services/gdpr";

interface Brand {
  ctx: OrgContext;
  productIds: string[];
  creatorIds: string[];
  campaignId: string;
  collaborationIds: string[];
  week: string;
  recommendationIds: string[];
}

async function setupBrand(name: string, shopKey: string): Promise<Brand> {
  const orgId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  await db.insert(user).values({ id: userId, name: `Owner ${name}`, email: `${userId}@example.test`, emailVerified: true });
  await db.insert(organization).values({ id: orgId, name, slug: `${name.toLowerCase().replace(/\W+/g, "-")}-${orgId.slice(0, 6)}`, createdAt: new Date() });
  await db.insert(member).values({ id: crypto.randomUUID(), organizationId: orgId, userId, role: "owner", createdAt: new Date() });
  const ctx: OrgContext = { orgId, userId, role: "owner", orgName: name, user: { name: `Owner ${name}`, email: `${userId}@example.test` } };

  await completeShopConnection(createOAuthState(orgId, userId), `mock.${shopKey}.${orgId.slice(0, 8).replace(/-/g, "")}`);
  const products = await listProducts(ctx);
  const creators = await discoverCreators(ctx, { categories: ["Beauté & soins", "Sport & fitness", "Maison & déco", "Bébé & enfants"] }, 60);
  await scoreCreatorsForProduct(ctx, products[0]!.id);
  const campaignId = await createCampaign(ctx, {
    name: `Lancement ${name}`,
    productIds: [products[0]!.id],
    creatorIds: creators.slice(0, 40).map((c) => c.id),
    commissionPercent: 20,
    brief: null,
    tone: "chaleureux",
    offerFreeSample: true,
    followUpAfterDays: 3,
    maxFollowUps: 2,
    endsAt: null,
  });
  await setMessageStatus(ctx, campaignId, "all", "approved");
  await sendCampaign(ctx, campaignId);
  await advanceSimulation(ctx, 25);
  const rec = await generateWeeklyRecommendations(ctx, new Date(), { sendEmail: false });
  const detail = await getCampaignDetail(ctx, campaignId);
  return {
    ctx,
    productIds: products.map((p) => p.id),
    creatorIds: creators.map((c) => c.id),
    campaignId,
    collaborationIds: detail.collaborations.map((c) => c.id),
    week: rec.week,
    recommendationIds: (await listRecommendations(ctx, rec.week)).map((r) => r.id),
  };
}

let A: Brand;
let B: Brand;

beforeAll(async () => {
  A = await setupBrand("Maison Lumière", "lumiere");
  B = await setupBrand("Atelier Sportif", "atelier-sport");
}, 120_000);

afterAll(async () => {
  await closeDb();
});

describe("organization isolation", () => {
  it("every tenant table carries a non-null organization_id", () => {
    const technical = new Set(["rate_limit_bucket", "mock_tt_invitation", "user", "session", "account", "verification", "two_factor", "passkey", "organization", "rate_limit", "member", "invitation"]);
    const tables = (Object.values(schema) as unknown[]).filter((t): t is PgTable => t instanceof PgTable);
    const tenant = tables.filter((t) => !technical.has(getTableName(t)));
    expect(tenant.length).toBeGreaterThanOrEqual(12);
    for (const t of tenant) {
      const col = (getTableColumns(t) as Record<string, { notNull: boolean } | undefined>).organizationId;
      expect(col, `${getTableName(t)} must have organization_id`).toBeDefined();
      expect(col!.notNull, `${getTableName(t)}.organization_id must be NOT NULL`).toBe(true);
    }
  });

  it("the full flow produced data for both brands", () => {
    for (const b of [A, B]) {
      expect(b.productIds.length).toBeGreaterThan(3);
      expect(b.creatorIds.length).toBeGreaterThan(10);
      expect(b.collaborationIds.length).toBeGreaterThan(10);
    }
  });

  it("lists only the brand's own catalog, creators, campaigns and pipeline", async () => {
    const products = await listProducts(A.ctx);
    expect(products.every((p) => p.organizationId === A.ctx.orgId)).toBe(true);
    expect(products.some((p) => B.productIds.includes(p.id))).toBe(false);

    const creators = await listCreators(A.ctx, { productId: B.productIds[0] });
    expect(creators.every((c) => c.organizationId === A.ctx.orgId)).toBe(true);
    // B's product id must not leak B's scores into A's listing
    expect(creators.every((c) => c.score === null)).toBe(true);

    const campaigns = await listCampaigns(A.ctx);
    expect(campaigns.map((c) => c.id)).toEqual([A.campaignId]);

    const pipeline = await listPipeline(A.ctx, { includeDraft: true });
    expect(pipeline.length).toBeGreaterThan(0);
    expect(pipeline.some((p) => B.collaborationIds.includes(p.id))).toBe(false);
    expect(await listPipeline(A.ctx, { campaignId: B.campaignId })).toEqual([]);
  });

  it("refuses direct access to another brand's records", async () => {
    await expect(getCampaign(A.ctx, B.campaignId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(getCampaignDetail(A.ctx, B.campaignId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(moveCollaboration(A.ctx, B.collaborationIds[0]!, "stopped")).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateMessage(A.ctx, B.collaborationIds[0]!, "Un message suffisamment long pour être valide.")).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateCommission(A.ctx, B.collaborationIds[0]!, 2500)).rejects.toBeInstanceOf(NotFoundError);
    await expect(scoreCreatorsForProduct(A.ctx, B.productIds[0]!)).rejects.toBeInstanceOf(NotFoundError);
    expect(await listEvents(A.ctx, B.collaborationIds[0]!)).toEqual([]);
    if (B.recommendationIds[0]) await expect(applyRecommendation(A.ctx, B.recommendationIds[0])).rejects.toBeInstanceOf(NotFoundError);
  });

  it("refuses to attach another brand's products or creators to a campaign", async () => {
    await expect(
      createCampaign(A.ctx, {
        name: "Tentative",
        productIds: [B.productIds[0]!],
        creatorIds: [A.creatorIds[0]!],
        commissionPercent: 15,
        tone: "chaleureux",
        offerFreeSample: true,
        followUpAfterDays: 3,
        maxFollowUps: 2,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      createCampaign(A.ctx, {
        name: "Tentative",
        productIds: [A.productIds[0]!],
        creatorIds: [B.creatorIds[0]!],
        commissionPercent: 15,
        tone: "chaleureux",
        offerFreeSample: true,
        followUpAfterDays: 3,
        maxFollowUps: 2,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("computes analytics from the brand's own orders only", async () => {
    const [own] = await db.execute<{ gmv: string }>(
      sql`select coalesce(sum(gmv_cents),0) as gmv from affiliate_order where organization_id = ${A.ctx.orgId} and status <> 'cancelled' and ordered_at >= now() - interval '30 days'`,
    );
    const k = await kpis(A.ctx, 30);
    expect(k.gmvCents).toBe(Number(own!.gmv));
    expect(k.gmvCents).toBeGreaterThan(0);
    const top = await topCreators(A.ctx, 30, 50);
    expect(top.every((t) => !B.creatorIds.includes(t.creatorId))).toBe(true);
  });

  it("returns only the brand's own recommendations", async () => {
    const recs = await listRecommendations(A.ctx, A.week);
    expect(recs.some((r) => B.recommendationIds.includes(r.id))).toBe(false);
  });

  it("re-running the weekly analysis keeps recommendation ids stable", async () => {
    const before = (await listRecommendations(A.ctx, A.week)).map((r) => r.id).sort();
    await generateWeeklyRecommendations(A.ctx, new Date(), { sendEmail: false });
    const after = (await listRecommendations(A.ctx, A.week)).map((r) => r.id).sort();
    expect(after).toEqual(before);
  });

  it("exports only the brand's own data", async () => {
    const dump = await exportOrganizationData(A.ctx);
    const json = JSON.stringify(dump);
    expect(json).not.toContain(B.ctx.orgId);
    expect(json).not.toContain(B.campaignId);
    expect(json).not.toMatch(/access_?token/i);
    expect(dump.collaborations.length).toBe(A.collaborationIds.length);
  });

  it("deleting brand B erases all of B and nothing of A", async () => {
    await deleteOrganizationData(B.ctx, "Atelier Sportif");
    const [left] = await db.execute<{ n: number }>(sql`select count(*)::int as n from collaboration where organization_id = ${B.ctx.orgId}`);
    expect(left!.n).toBe(0);
    const [orders] = await db.execute<{ n: number }>(sql`select count(*)::int as n from affiliate_order where organization_id = ${B.ctx.orgId}`);
    expect(orders!.n).toBe(0);
    expect((await listPipeline(A.ctx, { includeDraft: true })).length).toBe(A.collaborationIds.length);
  });
});
