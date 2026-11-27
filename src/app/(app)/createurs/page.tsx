import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireOrg } from "@/server/auth/context";
import { listProducts } from "@/server/services/catalog";
import { countCreators, listCreators } from "@/server/services/creators";
import { pendingBatches } from "@/server/services/scoring";
import { getActiveShop } from "@/server/services/shops";
import { isAiEnabled } from "@/server/ai/client";
import { CreatorsView } from "./creators-view";

export const metadata: Metadata = { title: "Créateurs" };

type SP = { produit?: string; cat?: string; q?: string; gmv?: string; min?: string; max?: string; score?: string };

export default async function CreatorsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const [shop, products] = await Promise.all([getActiveShop(ctx), listProducts(ctx)]);
  const productId = products.find((p) => p.id === sp.produit)?.id ?? products[0]?.id ?? null;
  const filters = {
    productId,
    categories: sp.cat ? sp.cat.split(",").filter(Boolean) : undefined,
    q: sp.q || undefined,
    minGmvCents: sp.gmv ? Number(sp.gmv) * 100 : undefined,
    minFollowers: sp.min ? Number(sp.min) : undefined,
    maxFollowers: sp.max ? Number(sp.max) : undefined,
    minScore: sp.score ? Number(sp.score) : undefined,
  };
  const [creators, total, batches] = await Promise.all([listCreators(ctx, filters), countCreators(ctx), pendingBatches(ctx)]);
  return (
    <>
      <PageHeader
        title="Créateurs"
        description="Recherchez des créateurs sur le marketplace TikTok Shop, puis laissez l’IA les noter pour chacun de vos produits. Survolez un score pour lire l’explication."
      />
      <CreatorsView
        hasShop={Boolean(shop)}
        aiEnabled={isAiEnabled()}
        totalCached={total}
        pendingBatches={batches.length}
        products={products.map((p) => ({ value: p.id, label: p.title, category: p.category }))}
        productId={productId}
        filters={{ cat: filters.categories ?? [], q: sp.q ?? "", gmv: sp.gmv ?? "", min: sp.min ?? "", max: sp.max ?? "", score: sp.score ?? "" }}
        creators={creators.map((c) => ({
          id: c.id,
          handle: c.handle,
          displayName: c.displayName,
          avatarUrl: c.avatarUrl,
          bio: c.bio,
          followerCount: c.followerCount,
          categories: c.categories,
          gmv30dCents: c.gmv30dCents,
          avgViews: c.avgViews,
          engagementRate: c.engagementRate,
          franceShare: c.audience?.franceShare ?? null,
          femaleShare: c.audience?.femaleShare ?? null,
          score: c.score,
          scoreExplanation: c.scoreExplanation,
          scoreStrengths: c.scoreStrengths,
          scoreRisks: c.scoreRisks,
          scoreSource: c.scoreSource,
        }))}
      />
    </>
  );
}
