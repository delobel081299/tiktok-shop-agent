import { eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { affiliateOrder, campaign, collaboration, collaborationEvent, shopConnection } from "@/server/db/schema";
import { shiftMockShopTime } from "@/server/tiktok/mock/client";
import { runFollowUps, syncShop } from "./pipeline";
import { orgWhere, UserError, type OrgScope } from "./scope";
import { getActiveShop } from "./shops";

const DAY = 86_400_000;

/**
 * Demo tool (mock shops only): pretend `days` have passed by moving the brand's whole history back in
 * time, then run the sync and follow-ups as the scheduler would. Lets a demo show acceptances,
 * videos, sales and relances in a few clicks without a second clock in the codebase.
 */
export async function advanceSimulation(scope: OrgScope, days: number) {
  if (days < 1 || days > 30) throw new UserError("Choisissez entre 1 et 30 jours.");
  const shop = await getActiveShop(scope);
  if (!shop || shop.provider !== "mock") throw new UserError("La simulation n’est disponible qu’avec une boutique de démonstration.");
  const interval = sql.raw(`interval '${Math.floor(days)} days'`);
  const shift = (col: unknown) => sql`${col} - ${interval}`;
  await db.transaction(async (tx) => {
    await tx
      .update(collaboration)
      .set({
        invitedAt: shift(collaboration.invitedAt),
        respondedAt: shift(collaboration.respondedAt),
        sampleSentAt: shift(collaboration.sampleSentAt),
        videoPostedAt: shift(collaboration.videoPostedAt),
        firstSaleAt: shift(collaboration.firstSaleAt),
        lastSaleAt: shift(collaboration.lastSaleAt),
        stoppedAt: shift(collaboration.stoppedAt),
        lastFollowUpAt: shift(collaboration.lastFollowUpAt),
        nextFollowUpAt: shift(collaboration.nextFollowUpAt),
      })
      .where(orgWhere(collaboration, scope));
    await tx.update(collaborationEvent).set({ createdAt: shift(collaborationEvent.createdAt) }).where(orgWhere(collaborationEvent, scope));
    await tx.update(affiliateOrder).set({ orderedAt: shift(affiliateOrder.orderedAt) }).where(orgWhere(affiliateOrder, scope));
    await tx.update(campaign).set({ sentAt: shift(campaign.sentAt) }).where(orgWhere(campaign, scope));
    await tx.update(shopConnection).set({ lastSyncedAt: shift(shopConnection.lastSyncedAt) }).where(eq(shopConnection.id, shop.id));
  });
  await shiftMockShopTime(shop.externalShopId, days * DAY);
  const sync = await syncShop(scope);
  const followUps = await runFollowUps(scope, new Date());
  return { ...sync, ...followUps };
}
