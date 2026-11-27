import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireOrg } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { getCampaignDetail } from "@/server/services/campaigns";
import { NotFoundError } from "@/server/services/scope";
import { CampaignDetail } from "./campaign-detail";

export const metadata: Metadata = { title: "Campagne" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOrg();
  const { id } = await params;
  let detail;
  try {
    detail = await getCampaignDetail(ctx, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const c = detail.campaign;
  return (
    <CampaignDetail
      canSend={can(ctx.role, "campaign", "send")}
      canDelete={can(ctx.role, "campaign", "delete")}
      campaign={{
        id: c.id,
        name: c.name,
        status: c.status,
        commissionBps: c.commissionBps,
        tone: c.tone,
        brief: c.brief,
        offerFreeSample: c.offerFreeSample,
        followUpAfterDays: c.followUpAfterDays,
        maxFollowUps: c.maxFollowUps,
        endsAt: c.endsAt?.toISOString() ?? null,
        sentAt: c.sentAt?.toISOString() ?? null,
      }}
      products={detail.products}
      collaborations={detail.collaborations}
    />
  );
}
