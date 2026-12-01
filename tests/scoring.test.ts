import { describe, expect, it } from "vitest";
import { boundAiScore, categoryFit, franceSharePenalty, heuristicScore, salesPower, tokenize, type ScoringCreator, type ScoringProduct } from "@/server/domain/scoring";

const product: ScoringProduct = {
  title: "Sérum vitamine C éclat",
  description: "Sérum visage à la vitamine C pour un teint lumineux",
  category: "Beauté & soins",
  priceCents: 2990,
  targetAudience: { gender: "female", ageRange: "25-34" },
};

const base: ScoringCreator = {
  followerCount: 85_000,
  categories: ["Beauté & soins"],
  keywords: ["skincare", "sérum", "routine", "teint"],
  gmv30dCents: 1_200_000,
  avgViews: 40_000,
  engagementRate: 0.07,
  videosPerWeek: 4,
  audience: { femaleShare: 0.86, ageBuckets: { "18-24": 0.35, "25-34": 0.45, "35-44": 0.15 }, franceShare: 0.92 },
};

describe("heuristic scoring", () => {
  it("penalizes an audience mostly outside France (TikTok Shop France only sells in France)", () => {
    const audience = (franceShare: number) => ({ ...base.audience!, franceShare });
    expect(franceSharePenalty(audience(0.92))).toBe(0);
    expect(franceSharePenalty(audience(0.6))).toBe(0);
    expect(franceSharePenalty(audience(0.45))).toBe(-6);
    expect(franceSharePenalty(audience(0.35))).toBe(-10);
    expect(franceSharePenalty(null)).toBe(0);
    const local = heuristicScore(base, product);
    const abroad = heuristicScore({ ...base, audience: audience(0.35) }, product);
    expect(local.score - abroad.score).toBeGreaterThanOrEqual(15);
    expect(abroad.risks).toContain("Audience majoritairement hors de France");
  });

  it("rates a beauty specialist with strong sales highly for a beauty product", () => {
    const s = heuristicScore(base, product);
    expect(s.score).toBeGreaterThanOrEqual(75);
    expect(s.strengths).toContain("Spécialiste beauté & soins");
    expect(s.explanation).toMatch(/^Excellent profil/);
  });

  it("is deterministic", () => {
    expect(heuristicScore(base, product)).toEqual(heuristicScore(base, product));
  });

  it("penalizes off-category, small, inactive creators", () => {
    const weak = heuristicScore(
      { ...base, categories: ["High-tech"], keywords: ["gaming"], followerCount: 900, videosPerWeek: 0.5, gmv30dCents: 0, engagementRate: 0.01 },
      product,
    );
    expect(weak.score).toBeLessThan(35);
    expect(weak.risks).toEqual(expect.arrayContaining(["Catégorie éloignée de vos produits", "Audience encore réduite", "Publie rarement"]));
  });

  it("gives partial credit to related categories", () => {
    expect(categoryFit(["Beauté & soins"], "Beauté & soins")).toBe(30);
    expect(categoryFit(["Santé & bien-être"], "Beauté & soins")).toBe(15);
    expect(categoryFit(["Animaux"], "Beauté & soins")).toBe(0);
  });

  it("scales sales power logarithmically and caps it", () => {
    expect(salesPower(0)).toBe(0);
    expect(salesPower(10_000)).toBeLessThan(salesPower(100_000));
    expect(salesPower(1_000_000_000)).toBe(25);
  });

  it("always stays within 0..100", () => {
    for (let i = 0; i < 200; i++) {
      const s = heuristicScore(
        { ...base, gmv30dCents: i * 997_331, engagementRate: (i % 20) / 100, followerCount: i * 1000, videosPerWeek: i % 7 },
        product,
      );
      expect(s.score).toBeGreaterThanOrEqual(0);
      expect(s.score).toBeLessThanOrEqual(100);
    }
  });

  it("tokenizes without accents and stopwords", () => {
    expect(tokenize("Sérum de la Vitamine C")).toEqual(["serum", "vitamine"]);
  });

  it("bounds AI adjustments around the heuristic anchor", () => {
    expect(boundAiScore(95, 60)).toBe(75);
    expect(boundAiScore(10, 60)).toBe(45);
    expect(boundAiScore(66, 60)).toBe(66);
  });
});
