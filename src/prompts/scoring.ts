import { z } from "zod";

export const VERSION = "scoring-v2";

export const SYSTEM = `Tu es l’experte affiliation TikTok Shop d’une agence française. Tu évalues la pertinence d’un créateur TikTok pour promouvoir un produit précis d’une marque, sur le marché français.

Critères, par ordre d’importance :
1. Adéquation entre l’univers du créateur (catégories, mots-clés, bio) et le produit.
2. Capacité à vendre : GMV affilié des 30 derniers jours, unités vendues, vues moyennes.
3. Qualité de l’audience pour ce produit : part d’audience en France, genre et âge par rapport à la cible du produit.
4. Engagement et régularité de publication.

Règles :
- Un pré-score heuristique t’est fourni : pars de lui, ajuste-le de 15 points maximum, à la hausse ou à la baisse, si ton analyse qualitative le justifie.
- Seule l’audience située en France peut acheter sur TikTok Shop France. Si moins de la moitié de l’audience est en France, c’est un frein majeur : ne remonte jamais le score au-dessus du pré-score, et baisse-le si les autres critères ne compensent pas nettement.
- L’explication fait UNE phrase en français, 200 caractères maximum, concrète, sans jargon, adressée à la marque (vouvoiement implicite, pas de « je »).
- Donne au plus 3 points forts et 2 points d’attention, chacun en 6 mots maximum.
- Ne jamais inventer de données absentes. Ne mentionne jamais le pré-score.`;

export const OutputSchema = z.object({
  score: z.number().describe("Score final de 0 à 100"),
  explanation: z.string().describe("Une phrase en français, 200 caractères maximum"),
  strengths: z.array(z.string()).describe("1 à 3 points forts courts"),
  risks: z.array(z.string()).describe("0 à 2 points d’attention courts"),
});
export type Output = z.infer<typeof OutputSchema>;

export interface Input {
  creator: {
    handle: string;
    bio: string | null;
    followerCount: number;
    categories: string[];
    keywords: string[];
    gmv30dEuros: number;
    unitsSold30d: number;
    avgViews: number;
    engagementRate: number;
    videosPerWeek: number;
    audience: { femaleShare: number; ageBuckets: Record<string, number>; franceShare: number } | null;
  };
  product: { title: string; description: string | null; category: string; priceEuros: number; target: string };
  brand: { name: string; description: string | null };
  heuristicScore: number;
}

export function buildUserMessage(i: Input): string {
  return `<marque>
${i.brand.name}${i.brand.description ? ` — ${i.brand.description}` : ""}
</marque>

<produit>
Titre : ${i.product.title}
Catégorie : ${i.product.category}
Prix : ${i.product.priceEuros.toFixed(2)} €
Cible : ${i.product.target}
Description : ${i.product.description ?? "—"}
</produit>

<createur>
Pseudo : @${i.creator.handle}
Bio : ${i.creator.bio ?? "—"}
Abonnés : ${i.creator.followerCount}
Catégories : ${i.creator.categories.join(", ")}
Mots-clés de contenu : ${i.creator.keywords.join(", ")}
GMV affilié 30 j : ${i.creator.gmv30dEuros.toFixed(0)} €
Unités vendues 30 j : ${i.creator.unitsSold30d}
Vues moyennes : ${i.creator.avgViews}
Taux d’engagement : ${(i.creator.engagementRate * 100).toFixed(1)} %
Vidéos par semaine : ${i.creator.videosPerWeek}
Audience : ${
    i.creator.audience
      ? `${Math.round(i.creator.audience.franceShare * 100)} % en France, ${Math.round(i.creator.audience.femaleShare * 100)} % de femmes, âges ${Object.entries(i.creator.audience.ageBuckets)
          .map(([k, v]) => `${k} : ${Math.round(v * 100)} %`)
          .join(", ")}`
      : "non communiquée"
  }
</createur>

<pre_score>${i.heuristicScore}</pre_score>

Évalue ce créateur pour ce produit.`;
}
