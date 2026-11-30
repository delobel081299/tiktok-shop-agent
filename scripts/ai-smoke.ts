/**
 * Real-AI smoke test: `pnpm ai:smoke`
 *
 * Calls the real Anthropic API once for each use case (scoring, invitation, follow-up) and fails if any of
 * them silently fell back to the heuristic. Needs ANTHROPIC_API_KEY; never prints it.
 * No database needed. Cost: three small calls.
 */
import "dotenv/config";
import { aiModel, isAiEnabled } from "@/server/ai/client";
import { generateFollowUpMessage, generateInvitationMessages } from "@/server/ai/messages";
import { scoreNow, type ScoreRequest } from "@/server/ai/scoring";
import { env } from "@/server/env";

const brand = {
  name: "Maison Lumière",
  description: "Soins visage naturels fabriqués en Provence, formules courtes et peaux sensibles.",
  voice: "Chaleureuse, simple, sans jargon.",
};

const creator = {
  handle: "clara.glow",
  displayName: "Clara | routine peau sensible",
  bio: "Peau sensible, routines simples, tests honnêtes. Lyon.",
  categories: ["Beauté & soins"],
  keywords: ["skincare", "peau sensible", "routine"],
};

const scoreRequest: ScoreRequest = {
  key: "smoke:1",
  creator: {
    ...creator,
    followerCount: 84_000,
    gmv30dCents: 412_000,
    unitsSold30d: 190,
    avgViews: 36_000,
    engagementRate: 0.061,
    videosPerWeek: 4,
    audience: { femaleShare: 0.86, ageBuckets: { "18-24": 0.38, "25-34": 0.41, "35-44": 0.15 }, franceShare: 0.9 },
  },
  product: {
    title: "Sérum apaisant à l'aloe vera",
    description: "Sérum hydratant pour peaux sensibles, 30 ml.",
    category: "Beauté & soins",
    priceCents: 2_490,
    targetAudience: { gender: "female", ageRange: "18-35" },
  },
  brand: { name: brand.name, description: brand.description },
};

async function step<T extends { source: "ai" | "heuristic" }>(name: string, run: () => Promise<T>): Promise<T> {
  const t0 = Date.now();
  const out = await run();
  const ok = out.source === "ai";
  console.log(`${ok ? "OK " : "KO "} ${name} — ${out.source}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (!ok) process.exitCode = 1;
  return out;
}

async function main() {
  if (!isAiEnabled()) {
    console.error("ANTHROPIC_API_KEY absente : rien à tester.");
    process.exit(1);
  }
  console.log(`Modèle : ${aiModel()}, effort : ${env().ANTHROPIC_EFFORT}\n`);

  const score = await step("Notation", () => scoreNow([scoreRequest]).then((r) => r[0]!));
  console.log(`    score ${score.score} (heuristique ${score.heuristicScore}) : ${score.explanation}\n`);

  const invite = await step("Message d'invitation", async () => {
    const r = await generateInvitationMessages([
      {
        brand,
        campaign: { name: "Lancement sérum", brief: "Faire découvrir le sérum aux peaux sensibles.", tone: "décontracté", commissionPercent: 15, freeSample: true },
        products: [{ title: scoreRequest.product.title, category: scoreRequest.product.category }],
        creator,
        scoreExplanation: score.explanation,
      },
    ]);
    return r[0]!;
  });
  console.log(`    ${invite.text}\n`);

  const followUp = await step("Relance", () =>
    generateFollowUpMessage({
      brandName: brand.name,
      tone: "décontracté",
      creatorName: "Clara",
      productTitle: scoreRequest.product.title,
      commissionPercent: 15,
      reason: "no_response",
      attempt: 1,
    }),
  );
  console.log(`    ${followUp.text}\n`);

  console.log(process.exitCode ? "Échec : au moins un appel est retombé sur l'heuristique (voir les logs [ai] ci-dessus)." : "Tout passe par l'IA.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
