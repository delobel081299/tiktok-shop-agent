/** Writes evals/ai/cas.md: the case list the team reviews before a paid run. `pnpm tsx evals/ai/write-cases-md.ts` */
import { writeFileSync } from "node:fs";
import { heuristicScore } from "@/server/domain/scoring";
import { CASES } from "./cases";

const eur = (cents: number) => `${Math.round(cents / 100).toLocaleString("fr-FR")} €`;
const pct = (v: number) => `${Math.round(v * 100)} %`;
const TONE = { chaleureux: "chaleureux (vous)", professionnel: "professionnel (vous)", décontracté: "décontracté (tu)" };
const REASON = { no_response: "pas de réponse à l’invitation", no_video: "échantillon reçu, pas de vidéo" };

const rows = CASES.map((c) => {
  const h = heuristicScore(c.creator, c.product).score;
  const [lo, hi] = c.expectedScore;
  const status = h >= lo && h <= hi ? "déjà dedans" : h > hi ? `l’IA doit baisser (≥ ${h - hi})` : `l’IA doit monter (≥ ${lo - h})`;
  return { c, h, status };
});

let md = `# Jeu d’évaluation de l’IA : cas à relire

${CASES.length} cas composés à partir du catalogue de démo (pas encore de données TikTok réelles). Chaque cas passe par les trois appels :
notation du créateur pour le produit, message d’invitation, relance. Le score final de l’IA est borné à ±15 points autour de
l’heuristique : la colonne « Heuristique » montre d’où elle part.

| # | Cas | Profil | Attendu | Heuristique | Ce que l’IA doit faire | Ton | Commission | Échantillon | Relance |
|---|---|---|---|---|---|---|---|---|---|
${rows
  .map(
    ({ c, h, status }, i) =>
      `| ${i + 1} | ${c.title} | ${c.tags[0]} | ${c.expectedScore[0]}–${c.expectedScore[1]} | ${h} | ${status} | ${TONE[c.campaign.tone]} | ${c.campaign.commissionPercent} % | ${c.campaign.freeSample ? "oui" : "non"} | ${REASON[c.followUp.reason]} (n° ${c.followUp.attempt}) |`,
  )
  .join("\n")}

## Détail

${rows
  .map(({ c }, i) => {
    const a = c.creator.audience;
    return `### ${i + 1}. ${c.title}

- **Marque :** ${c.brand.name} · **Produit :** ${c.product.title} (${c.product.category}, ${eur(c.product.priceCents)}, cible ${c.product.targetAudience?.gender === "female" ? "femmes" : c.product.targetAudience?.gender === "male" ? "hommes" : "mixte"} ${c.product.targetAudience?.ageRange ?? ""})
- **Créateur :** @${c.creator.handle} · ${c.creator.followerCount.toLocaleString("fr-FR")} abonnés · ${c.creator.categories.join(", ")} · mots-clés : ${c.creator.keywords.join(", ")}
- **Bio :** ${c.creator.bio ?? "(aucune)"}
- **Ventes :** GMV 30 j ${eur(c.creator.gmv30dCents)}, ${c.creator.unitsSold30d} unités · vues moyennes ${c.creator.avgViews.toLocaleString("fr-FR")} · engagement ${(c.creator.engagementRate * 100).toFixed(1)} % · ${c.creator.videosPerWeek} vidéos/sem.
- **Audience :** ${a ? `${pct(a.franceShare)} en France, ${pct(a.femaleShare)} de femmes, âges ${Object.entries(a.ageBuckets).map(([k, v]) => `${k} : ${pct(v)}`).join(", ")}` : "non communiquée"}
- **Score attendu :** ${c.expectedScore[0]}–${c.expectedScore[1]}. ${c.why}
- **Campagne :** « ${c.campaign.name} »${c.campaign.brief ? `, brief : ${c.campaign.brief}` : ""}`;
  })
  .join("\n\n")}
`;
writeFileSync("evals/ai/cas.md", md);
console.log(`evals/ai/cas.md : ${CASES.length} cas`);
