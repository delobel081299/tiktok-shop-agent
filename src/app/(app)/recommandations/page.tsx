import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { weekLabel } from "@/server/domain/week";
import { getDigest, latestWeek, listRecommendations } from "@/server/services/recommendations";
import { isAiEnabled } from "@/server/ai/client";
import { RecommendationsView } from "./recommendations-view";

export const metadata: Metadata = { title: "Recommandations" };

export default async function RecommendationsPage() {
  const ctx = await requireOrg();
  const week = await latestWeek(ctx);
  const [digest, recs] = week ? await Promise.all([getDigest(ctx, week), listRecommendations(ctx, week)]) : [null, []];
  return (
    <>
      <PageHeader
        title="Recommandations"
        description="Chaque lundi à 7 h, l’agent analyse la semaine : qui récompenser, qui relancer, qui arrêter. Un rapport part par e-mail aux propriétaires et administrateurs."
      />
      <RecommendationsView
        aiEnabled={isAiEnabled()}
        week={week ? weekLabel(week) : null}
        summary={digest?.summary ?? null}
        summarySource={digest?.source ?? null}
        emailedAt={digest?.emailedAt?.toISOString() ?? null}
        recommendations={recs}
      />
    </>
  );
}
