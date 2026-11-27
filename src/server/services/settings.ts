import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { organizationSettings, shopConnection } from "@/server/db/schema";
import { assertCan, type OrgContext, type OrgScope } from "./scope";

export type OrgSettings = typeof organizationSettings.$inferSelect;

export async function getSettings(scope: OrgScope): Promise<OrgSettings> {
  await db.insert(organizationSettings).values({ organizationId: scope.orgId, trialEndsAt: new Date(Date.now() + 14 * 86_400_000) }).onConflictDoNothing();
  const [s] = await db.select().from(organizationSettings).where(eq(organizationSettings.organizationId, scope.orgId));
  return s!;
}

export const SettingsInput = z.object({
  brandDescription: z.string().trim().max(500).nullable(),
  brandVoice: z.string().trim().max(300).nullable(),
  defaultCommissionPercent: z.number().min(1).max(80),
  weeklyReportEnabled: z.boolean(),
});

export async function updateSettings(ctx: OrgContext, raw: z.infer<typeof SettingsInput>) {
  assertCan(ctx, "organization", "update");
  const input = SettingsInput.parse(raw);
  await getSettings(ctx);
  await db
    .update(organizationSettings)
    .set({
      brandDescription: input.brandDescription || null,
      brandVoice: input.brandVoice || null,
      defaultCommissionBps: Math.round(input.defaultCommissionPercent * 100),
      weeklyReportEnabled: input.weeklyReportEnabled,
    })
    .where(eq(organizationSettings.organizationId, ctx.orgId));
}

/** Internal (scheduler): organizations with an active shop. Not tenant-scoped by design. */
export async function listOrgIdsWithActiveShop(): Promise<string[]> {
  const rows = await db.selectDistinct({ id: shopConnection.organizationId }).from(shopConnection).where(eq(shopConnection.status, "active"));
  return rows.map((r) => r.id);
}
