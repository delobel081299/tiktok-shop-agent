import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { dailySeries, funnel, kpis, productPerformance, topCreators } from "@/server/services/analytics";
import { listCampaigns } from "@/server/services/campaigns";
import { countCreators } from "@/server/services/creators";
import { listPipeline } from "@/server/services/pipeline";
import { getActiveShop } from "@/server/services/shops";
import { Dashboard } from "./dashboard";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.periode)) ? Number(sp.periode) : 30;
  const [k, series, top, prods, fun, shop, creators, campaigns, pipeline] = await Promise.all([
    kpis(ctx, days),
    dailySeries(ctx, days),
    topCreators(ctx, days, 8),
    productPerformance(ctx, days),
    funnel(ctx),
    getActiveShop(ctx),
    countCreators(ctx),
    listCampaigns(ctx),
    listPipeline(ctx),
  ]);
  const stageOf = new Map(pipeline.map((p) => [p.creatorId, p.stage]));
  return (
    <>
      <PageHeader title="Tableau de bord" description={`Ventes affiliées TikTok Shop de ${ctx.orgName}.`} />
      <Dashboard
        days={days}
        kpis={k}
        series={series}
        topCreators={top.map((t) => ({ ...t, stage: stageOf.get(t.creatorId) ?? "generating_sales" }))}
        products={prods}
        funnel={fun}
        onboarding={{ shop: Boolean(shop), creators: creators > 0, campaign: campaigns.length > 0, sent: campaigns.some((c) => c.invited > 0) }}
      />
    </>
  );
}
