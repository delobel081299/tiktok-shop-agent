import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { listProducts } from "@/server/services/catalog";
import { listCreators, listScores } from "@/server/services/creators";
import { getSettings } from "@/server/services/settings";
import { isAiEnabled } from "@/server/ai/client";
import { NewCampaignForm } from "./new-campaign-form";

export const metadata: Metadata = { title: "Nouvelle campagne" };

export default async function NewCampaignPage() {
  const ctx = await requireOrg();
  const [products, creators, scores, settings] = await Promise.all([listProducts(ctx), listCreators(ctx), listScores(ctx), getSettings(ctx)]);
  return (
    <>
      <PageHeader title="Nouvelle campagne" description="Choisissez les produits, la commission et les créateurs. L’IA rédige ensuite un message personnalisé pour chacun : rien ne part sans votre validation." />
      <NewCampaignForm
        aiEnabled={isAiEnabled()}
        defaultCommissionPercent={settings.defaultCommissionBps / 100}
        products={products.map((p) => ({ value: p.id, label: p.title }))}
        creators={creators.map((c) => ({ id: c.id, handle: c.handle, followerCount: c.followerCount }))}
        scores={scores}
      />
    </>
  );
}
