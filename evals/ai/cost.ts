/**
 * Monthly AI cost per brand, from the measured cost per call of an eval run and explicit volume assumptions.
 * Writes evals/ai/cout-par-marque.md.  `pnpm tsx evals/ai/cost.ts [variant]`
 */
import { readFileSync, writeFileSync } from "node:fs";
import { BATCH_DISCOUNT } from "./pricing";

const variant = process.argv[2] ?? "baseline";
/** Measured once on the demo brand with evals/ai/measure-weekly.ts (2026-12-01). */
const WEEKLY_REPORT_USD = 0.0445;
const EUR_PER_USD = 0.92; // rough conversion for the summary only

interface Call {
  useCase: string;
  cost_usd: number;
}
const rows = readFileSync(`.claude/hillclimb/ai/${variant}/results.jsonl`, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l) as { meta: { calls: Call[] } });
const mean = (u: string) => {
  const c = rows.flatMap((r) => r.meta.calls).filter((k) => k.useCase === u);
  return c.reduce((a, k) => a + k.cost_usd, 0) / c.length;
};
const unit = { scoring: mean("scoring"), invitation: mean("invitation"), followUp: mean("follow-up"), weekly: WEEKLY_REPORT_USD };

/** Volumes for one active brand in a month. `batchScorings` go through Message Batches (searches > 20 creators). */
const SCENARIOS = {
  "Usage typique": { batchScorings: 600, syncScorings: 100, invitations: 99, followUps: 108, weeklyReports: 4.3 },
  "Usage intensif": { batchScorings: 2000, syncScorings: 300, invitations: 330, followUps: 360, weeklyReports: 4.3 },
};

const lines = Object.entries(SCENARIOS).map(([name, v]) => {
  const parts = {
    "Notation (lots, −50 %)": v.batchScorings * unit.scoring * BATCH_DISCOUNT,
    "Notation (immédiate)": v.syncScorings * unit.scoring,
    Invitations: v.invitations * unit.invitation,
    Relances: v.followUps * unit.followUp,
    "Rapport du lundi": v.weeklyReports * unit.weekly,
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { name, v, parts, total };
});

const usd = (n: number, digits = 2) => `${n.toFixed(digits).replace(".", ",")} $`;
const md = `# Coût de l’IA par marque et par mois

Calculé le ${new Date().toISOString().slice(0, 10)} à partir du passage d’évaluation « ${variant} » (${rows.length} exécutions, claude-opus-5-5,
effort medium) : coût moyen mesuré par appel, multiplié par des volumes mensuels supposés. Prix : 4 $ / million de tokens en entrée,
20 $ en sortie, lots à −50 %. Recalcul : \`pnpm tsx evals/ai/cost.ts\`.

## Coût mesuré par appel

| Appel | Coût moyen |
|---|---|
| Notation d’un créateur pour un produit | ${usd(unit.scoring, 4)} (${usd(unit.scoring * BATCH_DISCOUNT, 4)} en lot) |
| Message d’invitation | ${usd(unit.invitation, 4)} |
| Relance | ${usd(unit.followUp, 4)} |
| Rapport du lundi | ${usd(unit.weekly, 4)} |

## Par marque et par mois

${lines
  .map(
    (l) => `### ${l.name} : ${usd(l.total)} (≈ ${Math.round(l.total * EUR_PER_USD)} €)

Volumes : ${l.v.batchScorings + l.v.syncScorings} notations (dont ${l.v.batchScorings} en lot), ${l.v.invitations} invitations, ${l.v.followUps} relances, ${String(l.v.weeklyReports).replace(".", ",")} rapports.

| Poste | Coût |
|---|---|
${Object.entries(l.parts)
  .map(([k, c]) => `| ${k} | ${usd(c)} |`)
  .join("\n")}`,
  )
  .join("\n\n")}

## Lecture

- Rapporté à un abonnement de 99 € ou 149 € par mois, l’IA pèse environ ${Math.round(((lines[0]!.total * EUR_PER_USD) / 99) * 100)} % du prix en usage typique et
  ${Math.round(((lines[1]!.total * EUR_PER_USD) / 149) * 100)} % en usage intensif sur l’offre à 149 €.
- Les invitations et relances coûtent plus que la notation : la sortie (texte rédigé et raisonnement) est facturée 5 fois l’entrée.
- Les volumes sont des hypothèses de bêta : à remplacer par les vrais volumes dès que des marques utilisent le produit.
`;
writeFileSync("evals/ai/cout-par-marque.md", md);
console.log(md);
