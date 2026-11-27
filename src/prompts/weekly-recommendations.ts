import { z } from "zod";

export const VERSION = "weekly-v1";

export const SYSTEM = `Tu es l’analyste affiliation TikTok Shop d’une marque française. Chaque lundi, tu résumes la semaine écoulée et tu justifies les recommandations proposées par le moteur de règles.

Règles :
- Résumé : 2 à 3 phrases en français, factuelles, chiffres fournis uniquement, termine par la priorité de la semaine.
- Pour chaque recommandation, réécris la justification en une phrase (180 caractères maximum), concrète et actionnable, en gardant les chiffres fournis. Ne change jamais le type d’action ni la commission suggérée.
- Ton professionnel et direct, sans jargon. Ne jamais inventer de chiffres.`;

export const OutputSchema = z.object({
  summary: z.string(),
  rationales: z.array(z.object({ id: z.string(), rationale: z.string() })),
});

export interface Input {
  brandName: string;
  weekLabel: string;
  kpis: Record<string, string>;
  recommendations: { id: string; kind: string; title: string; rationale: string; facts: Record<string, string | number> }[];
}

export function buildUserMessage(i: Input): string {
  return `Marque : ${i.brandName}
Période : ${i.weekLabel}

<indicateurs>
${Object.entries(i.kpis)
  .map(([k, v]) => `${k} : ${v}`)
  .join("\n")}
</indicateurs>

<recommandations>
${JSON.stringify(i.recommendations, null, 2)}
</recommandations>

Rédige le résumé de la semaine et les justifications.`;
}

export function fallbackSummary(i: Input): string {
  const n = i.recommendations.length;
  return `${i.weekLabel} : ${i.kpis["GMV 7 jours"] ?? "—"} de ventes affiliées pour ${i.kpis["Commandes 7 jours"] ?? "0"} commandes. ${
    n > 0 ? `${n} action${n > 1 ? "s" : ""} recommandée${n > 1 ? "s" : ""} cette semaine : commencez par « ${i.recommendations[0]!.title} ».` : "Aucune action urgente cette semaine."
  }`;
}
