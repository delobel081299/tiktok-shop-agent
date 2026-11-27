import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { listCampaigns } from "@/server/services/campaigns";
import { listBrandTasks, listPipeline } from "@/server/services/pipeline";
import { getActiveShop } from "@/server/services/shops";
import { PipelineBoard } from "./pipeline-board";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ campagne?: string }> }) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const [items, campaigns, shop, tasks] = await Promise.all([listPipeline(ctx, { campaignId: sp.campagne }), listCampaigns(ctx), getActiveShop(ctx), listBrandTasks(ctx)]);
  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Chaque créateur avance de l’invitation aux ventes. L’agent synchronise TikTok Shop toutes les heures et relance automatiquement ceux qui tardent."
      />
      <PipelineBoard
        campaignId={sp.campagne ?? null}
        isMock={shop?.provider === "mock"}
        lastSyncedAt={shop?.lastSyncedAt?.toISOString() ?? null}
        campaigns={campaigns.filter((c) => c.invited > 0).map((c) => ({ value: c.id, label: c.name }))}
        tasks={tasks.map((t) => ({
          id: t.e.id,
          handle: t.handle,
          type: t.e.type,
          message: String((t.e.payload as Record<string, unknown> | null)?.message ?? ""),
          createdAt: t.e.createdAt.toISOString(),
          collaborationId: t.e.collaborationId,
        }))}
        items={items.map((i) => ({
          ...i,
          invitedAt: i.invitedAt?.toISOString() ?? null,
          respondedAt: i.respondedAt?.toISOString() ?? null,
          sampleSentAt: i.sampleSentAt?.toISOString() ?? null,
          videoPostedAt: i.videoPostedAt?.toISOString() ?? null,
          lastSaleAt: i.lastSaleAt?.toISOString() ?? null,
          nextFollowUpAt: i.nextFollowUpAt?.toISOString() ?? null,
          updatedAt: i.updatedAt.toISOString(),
        }))}
      />
    </>
  );
}
