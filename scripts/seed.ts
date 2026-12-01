/**
 * Demo data: `pnpm db:seed` (locally), or `node dist/seed.mjs` inside the worker image (Railway staging).
 *
 * Creates (or resets) a ready-to-demo brand on the mock TikTok client:
 *   - owner  demo@shopagent.fr / ShopAgent-demo-2026   (e-mail verified)
 *   - admin  julien@agence-demo.fr / ShopAgent-demo-2026
 *   - pending invitation for lea@maisonlumiere-demo.fr
 *   - "Maison Lumière" mock shop, catalog, 200 creators scored for 2 products
 *   - 2 sent campaigns with ~6 weeks of simulated history (acceptances, videos, sales, follow-ups)
 *   - 1 campaign waiting for message review
 *   - this week's AI recommendations
 */
import "dotenv/config";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { closeDb, db } from "@/server/db/client";
import { account, invitation, member, organization, user } from "@/server/db/schema";
import { listProducts } from "@/server/services/catalog";
import { discoverCreators } from "@/server/services/creators";
import { createCampaign, getCampaignDetail, sendCampaign, setMessageStatus } from "@/server/services/campaigns";
import { advanceSimulation } from "@/server/services/demo";
import { createOAuthState } from "@/server/services/oauth-state";
import { generateWeeklyRecommendations } from "@/server/services/recommendations";
import { scoreCreatorsForProduct } from "@/server/services/scoring";
import type { OrgContext } from "@/server/services/scope";
import { completeShopConnection } from "@/server/services/shops";
import { getSettings } from "@/server/services/settings";
import { deleteMockShop } from "@/server/tiktok/mock/client";

const PASSWORD = "ShopAgent-demo-2026";
const OWNER = { email: "demo@shopagent.fr", name: "Camille Durand" };
const ADMIN = { email: "julien@agence-demo.fr", name: "Julien Morel" };
const BRAND = "Maison Lumière";

async function createUser(u: { email: string; name: string }) {
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name: u.name, email: u.email, emailVerified: true });
  await db.insert(account).values({ id: crypto.randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(PASSWORD) });
  return id;
}

async function reset() {
  const existing = await db.select({ id: user.id }).from(user).where(inArray(user.email, [OWNER.email, ADMIN.email]));
  const orgs = existing.length
    ? await db.select({ id: member.organizationId }).from(member).where(inArray(member.userId, existing.map((u) => u.id)))
    : [];
  if (orgs.length) {
    const { shopConnection } = await import("@/server/db/schema");
    const shops = await db.select({ ext: shopConnection.externalShopId }).from(shopConnection).where(inArray(shopConnection.organizationId, orgs.map((o) => o.id)));
    await deleteMockShop(shops.map((s) => s.ext));
    await db.delete(organization).where(inArray(organization.id, orgs.map((o) => o.id)));
  }
  if (existing.length) await db.delete(user).where(inArray(user.id, existing.map((u) => u.id)));
}

async function main() {
  // Railway sets RAILWAY_ENVIRONMENT_NAME: never wipe and fill the production database with demo accounts.
  if (process.env.RAILWAY_ENVIRONMENT_NAME === "production") throw new Error("Refusing to seed the production environment");
  console.log("→ Reset demo data");
  await reset();

  console.log("→ Users, brand and team");
  const ownerId = await createUser(OWNER);
  const adminId = await createUser(ADMIN);
  const orgId = crypto.randomUUID();
  await db.insert(organization).values({ id: orgId, name: BRAND, slug: `maison-lumiere-demo`, createdAt: new Date() });
  await db.insert(member).values([
    { id: crypto.randomUUID(), organizationId: orgId, userId: ownerId, role: "owner", createdAt: new Date() },
    { id: crypto.randomUUID(), organizationId: orgId, userId: adminId, role: "admin", createdAt: new Date() },
  ]);
  await db.insert(invitation).values({
    id: crypto.randomUUID(),
    organizationId: orgId,
    email: "lea@maisonlumiere-demo.fr",
    role: "member",
    status: "pending",
    expiresAt: new Date(Date.now() + 7 * 86_400_000),
    inviterId: ownerId,
    createdAt: new Date(),
  });
  const ctx: OrgContext = { orgId, userId: ownerId, role: "owner", orgName: BRAND, user: OWNER };
  await getSettings(ctx);
  const { organizationSettings } = await import("@/server/db/schema");
  await db
    .update(organizationSettings)
    .set({
      brandDescription: "Cosmétiques naturels fabriqués en Provence : soins visage et corps, formules courtes et efficaces.",
      brandVoice: "Chaleureuse et sincère, jamais dans l’exagération. On parle d’ingrédients et de résultats concrets.",
      defaultCommissionBps: 1500,
    })
    .where(eq(organizationSettings.organizationId, orgId));

  console.log("→ Connect mock TikTok shop + catalog");
  await completeShopConnection(createOAuthState(orgId, ownerId), "mock.lumiere.demo2026");
  const products = await listProducts(ctx);
  const serum = products.find((p) => p.title.startsWith("Sérum"))!;
  const coffret = products.find((p) => p.title.startsWith("Coffret"))!;

  console.log("→ Discover & score creators");
  await discoverCreators(ctx, {}, 200);
  await scoreCreatorsForProduct(ctx, serum.id);
  await scoreCreatorsForProduct(ctx, coffret.id);

  const { listCreators } = await import("@/server/services/creators");
  const bySerum = (await listCreators(ctx, { productId: serum.id })).filter((c) => c.score !== null);
  const byCoffret = (await listCreators(ctx, { productId: coffret.id })).filter((c) => c.score !== null);

  console.log("→ Campaign 1 (sent 5 weeks ago)");
  const c1 = await createCampaign(ctx, {
    name: "Lancement sérum vitamine C",
    productIds: [serum.id],
    creatorIds: bySerum.slice(0, 30).map((c) => c.id),
    commissionPercent: 15,
    brief: "Lancement du sérum vitamine C : formule clean, fabriqué en Provence, résultats visibles en 3 semaines.",
    tone: "chaleureux",
    offerFreeSample: true,
    followUpAfterDays: 3,
    maxFollowUps: 2,
    endsAt: null,
  });
  await setMessageStatus(ctx, c1, "all", "approved");
  await sendCampaign(ctx, c1);
  await advanceSimulation(ctx, 14);

  console.log("→ Campaign 2 (sent 3 weeks ago)");
  const used = new Set(bySerum.slice(0, 30).map((c) => c.id));
  const c2 = await createCampaign(ctx, {
    name: "Coffret routine glow — fêtes",
    productIds: [coffret.id, serum.id],
    creatorIds: byCoffret.filter((c) => !used.has(c.id)).slice(0, 20).map((c) => c.id),
    commissionPercent: 20,
    brief: "Coffret idéal pour les fêtes, idée cadeau premium.",
    tone: "décontracté",
    offerFreeSample: true,
    followUpAfterDays: 3,
    maxFollowUps: 2,
    endsAt: null,
  });
  await setMessageStatus(ctx, c2, "all", "approved");
  await sendCampaign(ctx, c2);
  for (const d of [7, 7, 7]) await advanceSimulation(ctx, d);

  console.log("→ Campaign 3 (waiting for review)");
  const used2 = new Set([...used, ...(await getCampaignDetail(ctx, c2)).collaborations.map((c) => c.creatorId)]);
  await createCampaign(ctx, {
    name: "Huile sèche — été",
    productIds: [products.find((p) => p.title.startsWith("Huile"))!.id],
    creatorIds: bySerum.filter((c) => !used2.has(c.id)).slice(0, 12).map((c) => c.id),
    commissionPercent: 18,
    brief: null,
    tone: "professionnel",
    offerFreeSample: false,
    followUpAfterDays: 4,
    maxFollowUps: 1,
    endsAt: null,
  });

  console.log("→ Weekly recommendations");
  const r = await generateWeeklyRecommendations(ctx, new Date(), { sendEmail: false });
  console.log(`  ${r.count} recommendations (${r.source})`);

  console.log(`\n✔ Demo ready. Sign in at ${process.env.APP_URL ?? "http://localhost:3000"}/connexion`);
  console.log(`  ${OWNER.email} / ${PASSWORD}  (owner)`);
  console.log(`  ${ADMIN.email} / ${PASSWORD}  (admin)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
