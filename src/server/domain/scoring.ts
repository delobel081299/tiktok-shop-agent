import { RELATED_CATEGORIES } from "./categories";

export interface ScoringCreator {
  followerCount: number;
  categories: string[];
  keywords: string[];
  gmv30dCents: number;
  avgViews: number;
  engagementRate: number; // 0..1
  videosPerWeek: number;
  audience?: { femaleShare: number; ageBuckets: Record<string, number>; franceShare: number } | null;
}

export interface ScoringProduct {
  title: string;
  description?: string | null;
  category: string;
  priceCents: number;
  targetAudience?: { gender?: "female" | "male" | "mixed"; ageRange?: string } | null;
}

export interface HeuristicScore {
  score: number; // 0..100
  factors: {
    categoryFit: number; // /30
    salesPower: number; // /25
    engagement: number; // /15
    audienceFit: number; // /20
    keywordFit: number; // /10
    penalties: number;
  };
  strengths: string[];
  risks: string[];
  explanation: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const STOPWORDS = new Set(["de", "du", "des", "la", "le", "les", "et", "en", "pour", "avec", "un", "une", "au", "aux", "à", "sur", "par"]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

export function categoryFit(creatorCategories: string[], productCategory: string): number {
  if (creatorCategories.includes(productCategory)) return 30;
  const related = RELATED_CATEGORIES[productCategory] ?? [];
  return creatorCategories.some((c) => related.includes(c)) ? 15 : 0;
}

/** Log-scaled GMV over 30 days: 0€ → 0, 100€ → ~10, 1 000€ → ~16, 10 000€ → ~21, ≥ 60 000€ → 25. */
export function salesPower(gmv30dCents: number): number {
  const euros = gmv30dCents / 100;
  if (euros <= 0) return 0;
  return clamp(Math.round(Math.log10(1 + euros) * 5.23 * 10) / 10, 0, 25);
}

export function engagementPoints(rate: number): number {
  // 1 % → 2, 4 % → 8, 7.5 %+ → 15
  return clamp(Math.round(rate * 200 * 10) / 10, 0, 15);
}

export function audienceFit(audience: ScoringCreator["audience"], product: ScoringProduct): number {
  if (!audience) return 8; // unknown audience: neutral-ish
  let pts = clamp(audience.franceShare, 0, 1) * 10; // FR market first
  const target = product.targetAudience?.gender ?? "mixed";
  const genderMatch =
    target === "female" ? audience.femaleShare : target === "male" ? 1 - audience.femaleShare : 1 - Math.abs(0.5 - audience.femaleShare);
  pts += clamp(genderMatch, 0, 1) * 6;
  const ageRange = product.targetAudience?.ageRange;
  // Full 4 points once half of the audience is in the target age bucket.
  pts += ageRange ? Math.min(1, (audience.ageBuckets[ageRange] ?? 0) / 0.5) * 4 : 2;
  return clamp(Math.round(pts * 10) / 10, 0, 20);
}

export function keywordFit(creatorKeywords: string[], product: ScoringProduct): number {
  const productTokens = new Set(tokenize(`${product.title} ${product.description ?? ""}`));
  const creatorTokens = new Set(creatorKeywords.flatMap(tokenize));
  let overlap = 0;
  for (const t of creatorTokens) if (productTokens.has(t)) overlap++;
  return clamp(overlap * 3.5, 0, 10);
}

/** Below this share of audience in France, the creator is penalized. */
export const FRANCE_SHARE_FLOOR = 0.6;

export function franceSharePenalty(audience: ScoringCreator["audience"]): number {
  if (!audience) return 0;
  const gap = FRANCE_SHARE_FLOOR - clamp(audience.franceShare, 0, 1);
  return gap > 0 ? -Math.round(gap * 40) : 0;
}

/**
 * Deterministic pre-score of a creator for a product. Used as-is without an AI key,
 * and as the anchor the AI refines (it may move the score by at most ±15 points).
 */
export function heuristicScore(creator: ScoringCreator, product: ScoringProduct): HeuristicScore {
  const f = {
    categoryFit: categoryFit(creator.categories, product.category),
    salesPower: salesPower(creator.gmv30dCents),
    engagement: engagementPoints(creator.engagementRate),
    audienceFit: audienceFit(creator.audience, product),
    keywordFit: keywordFit(creator.keywords, product),
    penalties: 0,
  };
  const strengths: string[] = [];
  const risks: string[] = [];

  if (f.categoryFit === 30) strengths.push(`Spécialiste ${product.category.toLowerCase()}`);
  else if (f.categoryFit === 15) strengths.push("Univers proche de votre catégorie");
  else risks.push("Catégorie éloignée de vos produits");

  if (f.salesPower >= 19) strengths.push("Vend déjà beaucoup sur TikTok Shop");
  else if (f.salesPower < 10) risks.push("Peu de ventes affiliées récentes");

  if (f.engagement >= 10) strengths.push("Communauté très engagée");
  else if (f.engagement < 4) risks.push("Engagement faible");

  if (creator.audience && creator.audience.franceShare >= 0.75) strengths.push("Audience majoritairement française");
  else if (creator.audience && creator.audience.franceShare < 0.5) risks.push("Audience majoritairement hors de France");
  else if (creator.audience && creator.audience.franceShare < FRANCE_SHARE_FLOOR) risks.push("Audience en partie hors de France");

  if (f.keywordFit >= 7) strengths.push("Contenus alignés avec le produit");

  // Only the audience in France can buy on TikTok Shop France: below the floor, reach and sales
  // power overstate what the creator can sell (-4 points per 10 % under 60 %).
  const france = franceSharePenalty(creator.audience);
  if (france < 0) f.penalties += france;

  if (creator.followerCount < 2_000) {
    f.penalties -= 5;
    risks.push("Audience encore réduite");
  }
  if (creator.videosPerWeek < 1) {
    f.penalties -= 4;
    risks.push("Publie rarement");
  }

  const raw = f.categoryFit + f.salesPower + f.engagement + f.audienceFit + f.keywordFit + f.penalties;
  const score = Math.round(clamp(raw, 0, 100));
  return { score, factors: f, strengths, risks, explanation: explain(score, strengths, risks) };
}

export function scoreLabel(score: number): "excellent" | "bon" | "moyen" | "faible" {
  return score >= 75 ? "excellent" : score >= 55 ? "bon" : score >= 35 ? "moyen" : "faible";
}

function explain(score: number, strengths: string[], risks: string[]): string {
  const label = scoreLabel(score);
  const head =
    label === "excellent"
      ? "Excellent profil pour ce produit"
      : label === "bon"
        ? "Bon potentiel"
        : label === "moyen"
          ? "Potentiel moyen"
          : "Peu adapté à ce produit";
  const plus = strengths.slice(0, 2).join(", ").toLowerCase();
  const minus = risks.slice(0, 1).join("").toLowerCase();
  return [head, plus ? ` : ${plus}` : "", minus ? `. Point d’attention : ${minus}` : "", "."].join("");
}

/** Bound the AI-adjusted score around the heuristic anchor. */
export function boundAiScore(aiScore: number, anchor: number, maxDelta = 15): number {
  return Math.round(clamp(aiScore, Math.max(0, anchor - maxDelta), Math.min(100, anchor + maxDelta)));
}
