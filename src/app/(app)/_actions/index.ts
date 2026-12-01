"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/server/auth/auth";
import { track } from "@/server/analytics";
import { orgAction } from "@/server/actions";
import type { Stage } from "@/server/domain/pipeline";
import { enqueue } from "@/server/jobs";
import {
  archiveCampaign,
  CampaignInput,
  createCampaign,
  deleteDraftCampaign,
  regenerateMessages,
  removeCreators,
  sendCampaign,
  setMessageStatus,
  updateMessage,
} from "@/server/services/campaigns";
import { syncCatalog } from "@/server/services/catalog";
import { discoverCreators } from "@/server/services/creators";
import { advanceSimulation } from "@/server/services/demo";
import { deleteOrganizationData } from "@/server/services/gdpr";
import { listEvents, moveCollaboration, sendFollowUpNow, syncShop, updateCommission } from "@/server/services/pipeline";
import { applyRecommendation, dismissRecommendation, generateWeeklyRecommendations } from "@/server/services/recommendations";
import { assertCan, UserError } from "@/server/services/scope";
import { pendingBatches, pollScoringBatch, scoreCreatorsForProduct } from "@/server/services/scoring";
import { SettingsInput, updateSettings } from "@/server/services/settings";
import { disconnectShop, startShopConnection } from "@/server/services/shops";
import { CATEGORIES } from "@/server/domain/categories";

const refresh = (...paths: string[]) => paths.forEach((p) => revalidatePath(p));

// ─── Shop ───────────────────────────────────────────────────────────────────

export const connectShopAction = orgAction(async (ctx) => startShopConnection(ctx));

export const disconnectShopAction = orgAction(async (ctx) => {
  await disconnectShop(ctx);
  revalidatePath("/", "layout");
});

export const syncCatalogAction = orgAction(async (ctx) => {
  const r = await syncCatalog(ctx);
  refresh("/boutique", "/createurs");
  return r;
});

export const syncShopAction = orgAction(async (ctx) => {
  const r = await syncShop(ctx);
  revalidatePath("/", "layout");
  return r;
});

// ─── Creators & scoring ─────────────────────────────────────────────────────

const DiscoverInput = z.object({
  categories: z.array(z.enum(CATEGORIES)).optional(),
  keywords: z.string().trim().max(60).optional(),
  minGmvEuros: z.number().min(0).optional(),
  minFollowers: z.number().int().min(0).optional(),
  maxFollowers: z.number().int().min(0).optional(),
  audienceGender: z.enum(["female", "male"]).optional(),
  minFranceShare: z.number().min(0).max(1).optional(),
});

export const discoverCreatorsAction = orgAction(async (ctx, raw: z.infer<typeof DiscoverInput>) => {
  const f = DiscoverInput.parse(raw);
  const found = await discoverCreators(ctx, {
    categories: f.categories,
    keywords: f.keywords || undefined,
    minGmvCents: f.minGmvEuros ? Math.round(f.minGmvEuros * 100) : undefined,
    minFollowers: f.minFollowers || undefined,
    maxFollowers: f.maxFollowers || undefined,
    audienceGender: f.audienceGender,
    minFranceShare: f.minFranceShare,
  });
  await track("creators_discovered", ctx.userId, ctx.orgId, { found: found.length });
  refresh("/createurs");
  return { count: found.length };
});

export const scoreCreatorsAction = orgAction(async (ctx, input: { productId: string; creatorIds?: string[] }) => {
  const r = await scoreCreatorsForProduct(ctx, input.productId, input.creatorIds);
  refresh("/createurs");
  return r;
});

export const pollBatchesAction = orgAction(async (ctx) => {
  let finished = 0;
  const pending = await pendingBatches(ctx);
  for (const b of pending) if (await pollScoringBatch(ctx, b.id)) finished++;
  if (finished) refresh("/createurs");
  return { pending: pending.length - finished, finished };
});

// ─── Campaigns ──────────────────────────────────────────────────────────────

export const createCampaignAction = orgAction(async (ctx, input: CampaignInput) => {
  const id = await createCampaign(ctx, input);
  await track("campaign_created", ctx.userId, ctx.orgId, { creators: input.creatorIds.length, products: input.productIds.length });
  refresh("/campagnes");
  return { id };
});

export const updateMessageAction = orgAction(async (ctx, input: { id: string; message: string; campaignId: string }) => {
  await updateMessage(ctx, input.id, input.message);
  refresh(`/campagnes/${input.campaignId}`);
});

export const setMessageStatusAction = orgAction(async (ctx, input: { campaignId: string; ids: string[] | "all"; status: "approved" | "rejected" | "draft" }) => {
  await setMessageStatus(ctx, input.campaignId, input.ids, input.status);
  refresh(`/campagnes/${input.campaignId}`);
});

export const regenerateMessagesAction = orgAction(async (ctx, input: { campaignId: string; ids: string[] }) => {
  const n = await regenerateMessages(ctx, input.campaignId, input.ids);
  refresh(`/campagnes/${input.campaignId}`);
  return { count: n };
});

export const removeCreatorsAction = orgAction(async (ctx, input: { campaignId: string; ids: string[] }) => {
  await removeCreators(ctx, input.campaignId, input.ids);
  refresh(`/campagnes/${input.campaignId}`);
});

export const sendCampaignAction = orgAction(async (ctx, campaignId: string) => {
  const r = await sendCampaign(ctx, campaignId);
  await track("campaign_sent", ctx.userId, ctx.orgId, { invitations: r.queued });
  refresh(`/campagnes/${campaignId}`, "/campagnes", "/pipeline");
  return r;
});

export const archiveCampaignAction = orgAction(async (ctx, campaignId: string) => {
  await archiveCampaign(ctx, campaignId);
  refresh("/campagnes", `/campagnes/${campaignId}`);
});

export const deleteDraftCampaignAction = orgAction(async (ctx, campaignId: string) => {
  await deleteDraftCampaign(ctx, campaignId);
  refresh("/campagnes");
});

// ─── Pipeline ───────────────────────────────────────────────────────────────

export const moveCollaborationAction = orgAction(async (ctx, input: { id: string; to: Stage }) => {
  await moveCollaboration(ctx, input.id, input.to);
  refresh("/pipeline");
});

export const updateCommissionAction = orgAction(async (ctx, input: { id: string; commissionPercent: number }) => {
  await updateCommission(ctx, input.id, Math.round(input.commissionPercent * 100));
  refresh("/pipeline");
});

export const followUpNowAction = orgAction(async (ctx, id: string) => {
  const r = await sendFollowUpNow(ctx, id);
  refresh("/pipeline");
  return r;
});

export const listEventsAction = orgAction(async (ctx, id: string) => listEvents(ctx, id));

export const advanceSimulationAction = orgAction(async (ctx, days: number) => {
  const r = await advanceSimulation(ctx, days);
  revalidatePath("/", "layout");
  return r;
});

// ─── Recommendations ────────────────────────────────────────────────────────

export const generateRecommendationsAction = orgAction(async (ctx, input: { sendEmail: boolean }) => {
  const r = await generateWeeklyRecommendations(ctx, new Date(), { sendEmail: input.sendEmail });
  refresh("/recommandations");
  return r;
});

export const applyRecommendationAction = orgAction(async (ctx, id: string) => {
  await applyRecommendation(ctx, id);
  await track("recommendation_applied", ctx.userId, ctx.orgId);
  refresh("/recommandations", "/pipeline");
});

export const dismissRecommendationAction = orgAction(async (ctx, id: string) => {
  await dismissRecommendation(ctx, id);
  refresh("/recommandations");
});

// ─── Settings & GDPR ────────────────────────────────────────────────────────

export const updateSettingsAction = orgAction(async (ctx, input: z.infer<typeof SettingsInput>) => {
  await updateSettings(ctx, input);
  refresh("/parametres");
});

export const updateBrandNameAction = orgAction(async (ctx, name: string) => {
  assertCan(ctx, "organization", "update");
  const n = name.trim();
  if (n.length < 2) throw new UserError("Le nom est trop court.");
  await auth.api.updateOrganization({ headers: await headers(), body: { organizationId: ctx.orgId, data: { name: n } } });
  revalidatePath("/", "layout");
});

export const deleteOrganizationAction = orgAction(async (ctx, confirmName: string) => {
  try {
    await deleteOrganizationData(ctx, confirmName);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Le nom")) throw new UserError(e.message);
    throw e;
  }
  revalidatePath("/", "layout");
});

// ─── Team (Better Auth organization plugin) ─────────────────────────────────

const InviteInput = z.object({ email: z.email("Adresse e-mail invalide"), role: z.enum(["admin", "member"]) });

export const inviteMemberAction = orgAction(async (ctx, raw: z.infer<typeof InviteInput>) => {
  assertCan(ctx, "invitation", "create");
  const input = InviteInput.parse(raw);
  await auth.api.createInvitation({ headers: await headers(), body: { email: input.email.toLowerCase(), role: input.role, organizationId: ctx.orgId, resend: true } });
  refresh("/equipe");
});

export const cancelInvitationAction = orgAction(async (ctx, invitationId: string) => {
  await auth.api.cancelInvitation({ headers: await headers(), body: { invitationId } });
  refresh("/equipe");
});

export const removeMemberAction = orgAction(async (ctx, memberId: string) => {
  assertCan(ctx, "member", "delete");
  await auth.api.removeMember({ headers: await headers(), body: { memberIdOrEmail: memberId, organizationId: ctx.orgId } });
  refresh("/equipe");
});

export const updateMemberRoleAction = orgAction(async (ctx, input: { memberId: string; role: "admin" | "member" | "owner" }) => {
  assertCan(ctx, "member", "update");
  await auth.api.updateMemberRole({ headers: await headers(), body: { memberId: input.memberId, role: input.role, organizationId: ctx.orgId } });
  refresh("/equipe");
});

/** Manual trigger from the UI (local without Trigger.dev, or "Actualiser" buttons). */
export const runFollowUpsAction = orgAction(async (ctx) => {
  await enqueue("run-follow-ups", { orgId: ctx.orgId });
  refresh("/pipeline");
});
