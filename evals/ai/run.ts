/**
 * Real-AI evaluation: every case goes through the app's own entry points (scoring, invitation, follow-up)
 * against the Anthropic API, then through the programmatic checks. Costs real money.
 *
 *   pnpm ai:eval --only lum-serum-skincare,lum-huile-hors-france --reps 1   # pilot
 *   pnpm ai:eval --reps 2 --max-usd 5                                        # full run
 *   pnpm ai:eval --variant pilote --regrade      # re-apply the checks to stored outputs, no API call
 *
 * Writes .claude/hillclimb/ai/<variant>/{results.jsonl,errors.jsonl,traces/} (resumable per case × rep) and
 * the team review sheet evals/ai/relecture/<variant>.md.
 */
import "dotenv/config";
import { AsyncLocalStorage } from "node:async_hooks";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { aiModel, isAiEnabled, mapLimit, onAiCall, type AiCallRecord } from "@/server/ai/client";
import { generateFollowUpMessage, generateInvitationMessages } from "@/server/ai/messages";
import { scoreNow } from "@/server/ai/scoring";
import { env } from "@/server/env";
import { invitationPrompt, type scoringPrompt } from "@/prompts";
import { CASES, type EvalCase } from "./cases";
import { checkFollowUp, checkInvitation, checkScoring, type CheckResult } from "./checks";
import { costUsd, type Usage } from "./pricing";

const { values: args } = parseArgs({
  options: {
    reps: { type: "string", default: "2" },
    only: { type: "string" },
    variant: { type: "string", default: "baseline" },
    "max-usd": { type: "string", default: "5" },
    concurrency: { type: "string", default: "4" },
    regrade: { type: "boolean", default: false },
  },
});

const REPS = Number(args.reps);
const MAX_USD = Number(args["max-usd"]);
const CASE_TIMEOUT_MS = 180_000;
const ROOT = ".claude/hillclimb/ai";
const DIR = `${ROOT}/${args.variant}`;

const METRICS = [
  { id: "score_in_range", label: "Score attendu", kind: "binary" },
  { id: "scoring_rules", label: "Règles notation", kind: "binary" },
  { id: "invite_rules", label: "Règles invit.", kind: "binary" },
  { id: "followup_rules", label: "Règles relance", kind: "binary" },
] as const;

interface Row {
  prompt_id: string;
  rep: number;
  prompt: string;
  tags: string[];
  stop_reason: string | null;
  status: "ok" | "truncated";
  grade: Record<(typeof METRICS)[number]["id"], number>;
  explanation: Partial<Record<(typeof METRICS)[number]["id"], string>>;
  model: string;
  usage: Usage;
  cost_usd: number;
  latency_s: number;
  meta: {
    expected: [number, number];
    heuristic: number;
    score: number;
    calls: { useCase: string; model: string; usage: Usage; cost_usd: number; latency_s: number; stop_reason: string | null }[];
    explanation: string;
    strengths: string[];
    risks: string[];
    invitation: string;
    followUp: string;
  };
}

const store = new AsyncLocalStorage<AiCallRecord[]>();
onAiCall((r) => store.getStore()?.push(r));

const sumUsage = (us: Usage[]): Usage =>
  us.reduce<Usage>(
    (a, u) => ({
      input_tokens: a.input_tokens + u.input_tokens,
      output_tokens: a.output_tokens + u.output_tokens,
      cache_read_input_tokens: (a.cache_read_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
      cache_creation_input_tokens: (a.cache_creation_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
    }),
    { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  );

const explain = (c: CheckResult) => (c.pass ? undefined : c.failures.join(" ; "));

class CaseError extends Error {
  constructor(
    public failureClass: "fallback" | "served-model-mismatch" | "timeout",
    message: string,
    public calls: AiCallRecord[],
  ) {
    super(message);
  }
}

/** Applies the checks to one case's outputs (raw model outputs, final score after the ±15 bound). */
function gradeCase(c: EvalCase, score: number, heuristic: number, rawScoring: scoringPrompt.Output, rawInvite: string, rawFollow: string): Pick<Row, "grade" | "explanation"> {
  const ctx = { tone: c.campaign.tone, commissionPercent: c.campaign.commissionPercent, freeSample: c.campaign.freeSample, productTitle: c.product.title, brandName: c.brand.name };
  const [lo, hi] = c.expectedScore;
  const inRange = score >= lo && score <= hi;
  const scoring = checkScoring(rawScoring);
  const invite = checkInvitation(rawInvite, ctx, invitationPrompt.MAX_LENGTH);
  const follow = checkFollowUp(rawFollow, ctx);
  return {
    grade: { score_in_range: inRange ? 1 : 0, scoring_rules: scoring.pass ? 1 : 0, invite_rules: invite.pass ? 1 : 0, followup_rules: follow.pass ? 1 : 0 },
    explanation: {
      score_in_range: inRange ? undefined : `score ${score} hors de ${lo}–${hi} (heuristique ${heuristic})`,
      scoring_rules: explain(scoring),
      invite_rules: explain(invite),
      followup_rules: explain(follow),
    },
  };
}

/** Re-applies the current checks to the stored outputs of a variant (no API call). */
function regrade() {
  const rows = readRows().map((r) => {
    const c = CASES.find((x) => x.id === r.prompt_id);
    if (!c) return r;
    const trace = JSON.parse(readFileSync(`${DIR}/traces/${r.prompt_id}_rep${r.rep}.json`, "utf8")) as { role: string; name?: string; content: string }[];
    const output = (name: string) => JSON.parse(trace.find((t) => t.role === "assistant" && t.name === name)!.content);
    return { ...r, ...gradeCase(c, r.meta.score, r.meta.heuristic, output("scoring"), output("invitation").message, output("follow-up").message) };
  });
  writeFileSync(`${DIR}/results.jsonl`, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  console.log(`${rows.length} exécutions renotées (${DIR})`);
}

async function runCase(c: EvalCase, rep: number): Promise<{ row: Row; trace: unknown[] }> {
  const calls: AiCallRecord[] = [];
  const work = store.run(calls, async () => {
    const [score] = await scoreNow([{ key: c.id, creator: c.creator, product: c.product, brand: { name: c.brand.name, description: c.brand.description } }]);
    const [invite] = await generateInvitationMessages([
      {
        brand: c.brand,
        campaign: { name: c.campaign.name, brief: c.campaign.brief, tone: c.campaign.tone, commissionPercent: c.campaign.commissionPercent, freeSample: c.campaign.freeSample },
        products: [{ title: c.product.title, category: c.product.category }],
        creator: { handle: c.creator.handle, displayName: c.creator.displayName, bio: c.creator.bio, categories: c.creator.categories, keywords: c.creator.keywords },
        scoreExplanation: score!.explanation,
      },
    ]);
    const followUp = await generateFollowUpMessage({
      brandName: c.brand.name,
      tone: c.campaign.tone,
      creatorName: c.creator.displayName.split(/[ |]/)[0] || c.creator.handle,
      productTitle: c.product.title,
      commissionPercent: c.campaign.commissionPercent,
      reason: c.followUp.reason,
      attempt: c.followUp.attempt,
    });
    return { score: score!, invite: invite!, followUp };
  });
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new CaseError("timeout", `case exceeded ${CASE_TIMEOUT_MS / 1000} s`, calls)), CASE_TIMEOUT_MS);
  });
  const out = await Promise.race([work, timeout]).finally(() => clearTimeout(timer));

  const sources = [out.score.source, out.invite.source, out.followUp.source];
  if (sources.includes("heuristic")) throw new CaseError("fallback", `heuristic fallback (${sources.join("/")}): see [ai] warnings above`, calls);
  const wrongModel = calls.find((k) => k.model !== aiModel());
  if (wrongModel) throw new CaseError("served-model-mismatch", `served by ${wrongModel.model}, expected ${aiModel()}`, calls);

  const byUse = (u: string) => calls.find((k) => k.useCase === u)!;
  const g = gradeCase(
    c,
    out.score.score,
    out.score.heuristicScore,
    byUse("scoring").output as scoringPrompt.Output,
    (byUse("invitation").output as { message: string }).message,
    (byUse("follow-up").output as { message: string }).message,
  );

  const callRows = calls.map((k) => ({
    useCase: k.useCase,
    model: k.model,
    usage: k.usage,
    cost_usd: costUsd(k.model, k.usage),
    latency_s: k.latencyMs / 1000,
    stop_reason: k.stopReason,
  }));
  const usage = sumUsage(calls.map((k) => k.usage));
  const row: Row = {
    prompt_id: c.id,
    rep,
    prompt: c.title,
    tags: c.tags,
    stop_reason: calls.at(-1)?.stopReason ?? null,
    status: calls.some((k) => k.stopReason === "max_tokens") ? "truncated" : "ok",
    ...g,
    model: calls[0]!.model,
    usage,
    cost_usd: callRows.reduce((a, k) => a + k.cost_usd, 0),
    latency_s: callRows.reduce((a, k) => a + k.latency_s, 0),
    meta: {
      expected: c.expectedScore,
      heuristic: out.score.heuristicScore,
      score: out.score.score,
      calls: callRows,
      explanation: out.score.explanation,
      strengths: out.score.strengths,
      risks: out.score.risks,
      invitation: out.invite.text,
      followUp: out.followUp.text,
    },
  };
  const trace = calls.flatMap((k) => [
    { role: "system", content: k.system },
    { role: "user", content: k.user },
    { role: "assistant", content: JSON.stringify(k.output, null, 2), name: k.useCase },
  ]);
  return { row, trace };
}

function wilson(pass: number, n: number): [number, number] {
  if (n === 0) return [0, 0];
  const z = 1.96;
  const p = pass / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

function readRows(): Row[] {
  const f = `${DIR}/results.jsonl`;
  return existsSync(f)
    ? readFileSync(f, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Row)
    : [];
}

function writeReviewSheet(rows: Row[]) {
  mkdirSync("evals/ai/relecture", { recursive: true });
  const first = new Map<string, Row>();
  for (const r of rows.sort((a, b) => a.rep - b.rep)) if (!first.has(r.prompt_id)) first.set(r.prompt_id, r);
  const fails = (r: Row) =>
    METRICS.filter((m) => r.grade[m.id] === 0)
      .map((m) => `- ❌ **${m.label}** : ${r.explanation[m.id]}`)
      .join("\n") || "- ✅ Tous les contrôles automatiques passent";
  const body = CASES.filter((c) => first.has(c.id))
    .map((c, i) => {
      const r = first.get(c.id)!;
      return `## ${i + 1}. ${c.title}

${c.brand.name} · ${c.product.title} · @${c.creator.handle} · ton ${c.campaign.tone}, ${c.campaign.commissionPercent} %, échantillon ${c.campaign.freeSample ? "oui" : "non"}

**Score : ${r.meta.score}** (attendu ${r.meta.expected[0]}–${r.meta.expected[1]}, heuristique ${r.meta.heuristic})
> ${r.meta.explanation}

Points forts : ${r.meta.strengths.join(" · ") || "—"} · Points d’attention : ${r.meta.risks.join(" · ") || "—"}

**Invitation**
> ${r.meta.invitation.replace(/\n/g, "\n> ")}

**Relance** (${c.followUp.reason === "no_response" ? "pas de réponse" : "pas de vidéo"}, n° ${c.followUp.attempt})
> ${r.meta.followUp.replace(/\n/g, "\n> ")}

Contrôles automatiques :
${fails(r)}

Relecture équipe : score ☐ juste ☐ trop haut ☐ trop bas · invitation ☐ à envoyer telle quelle ☐ à retoucher ☐ à refaire · relance ☐ ok ☐ à revoir
Commentaire :
`;
    })
    .join("\n---\n\n");
  writeFileSync(
    `evals/ai/relecture/${args.variant}.md`,
    `# Relecture des sorties de l’IA (${args.variant})

Modèle ${aiModel()}, effort ${env().ANTHROPIC_EFFORT}. Première répétition de chaque cas. Cochez une case par ligne, ajoutez un
commentaire si besoin. Les contrôles automatiques vérifient les règles écrites dans les prompts ; votre relecture juge le reste
(justesse du score, naturel du message, est-ce que vous l’enverriez).

${body}`,
  );
}

async function main() {
  const only = args.only?.split(",").map((s) => s.trim());
  const cases = only ? CASES.filter((c) => only.includes(c.id)) : CASES;
  if (only && cases.length !== only.length) throw new Error(`Unknown case id in --only: ${only.filter((id) => !CASES.some((c) => c.id === id)).join(", ")}`);
  if (args.regrade) {
    regrade();
    return summarize(cases, readRows().reduce((a, r) => a + r.cost_usd, 0), false);
  }
  if (!isAiEnabled()) throw new Error("ANTHROPIC_API_KEY is required (this eval calls the real API)");

  mkdirSync(`${DIR}/traces`, { recursive: true });
  writeFileSync(`${ROOT}/_state.json`, JSON.stringify({ flow: "ai", metrics: METRICS, perf_fields: ["latency_s", "usage"] }, null, 2));

  const done = new Set(readRows().map((r) => `${r.prompt_id}#${r.rep}`));
  const jobs = cases.flatMap((c) => Array.from({ length: REPS }, (_, rep) => ({ c, rep }))).filter((j) => !done.has(`${j.c.id}#${j.rep}`));
  let spent = readRows().reduce((a, r) => a + r.cost_usd, 0);
  let finished = 0;
  let stopped = false;
  console.log(`Modèle ${aiModel()}, effort ${env().ANTHROPIC_EFFORT} · ${jobs.length} exécutions à lancer (${done.size} déjà faites) · budget ${MAX_USD} $, déjà dépensé ${spent.toFixed(3)} $`);

  await mapLimit(jobs, Number(args.concurrency), async ({ c, rep }) => {
    // Budget guard: stop starting new cases once the next one could cross the cap.
    const avg = finished ? spent / (done.size + finished) : 0.1;
    if (stopped || spent + avg > MAX_USD) {
      stopped = true;
      return;
    }
    try {
      const { row, trace } = await runCase(c, rep);
      appendFileSync(`${DIR}/results.jsonl`, `${JSON.stringify(row)}\n`);
      writeFileSync(`${DIR}/traces/${c.id}_rep${rep}.json`, JSON.stringify(trace, null, 2));
      spent += row.cost_usd;
      const ko = METRICS.filter((m) => row.grade[m.id] === 0).map((m) => m.label);
      console.log(`${ko.length ? "KO" : "OK"} ${c.id} #${rep} · score ${row.meta.score} (attendu ${c.expectedScore.join("–")}) · ${row.cost_usd.toFixed(4)} $ · ${row.latency_s.toFixed(1)} s${ko.length ? ` · ${ko.join(", ")}` : ""}`);
    } catch (err) {
      const e = err instanceof CaseError ? err : new CaseError("fallback", err instanceof Error ? err.message : String(err), []);
      const cost = e.calls.reduce((a, k) => a + costUsd(k.model, k.usage), 0);
      spent += cost;
      appendFileSync(
        `${DIR}/errors.jsonl`,
        `${JSON.stringify({ prompt_id: c.id, rep, failure_class: e.failureClass, message: e.message, calls: e.calls.map((k) => ({ useCase: k.useCase, model: k.model, usage: k.usage })), cost_usd: cost, at: new Date().toISOString() })}\n`,
      );
      console.log(`ERREUR ${c.id} #${rep} · ${e.failureClass} : ${e.message}`);
    } finally {
      finished++;
    }
  });

  summarize(cases, spent, stopped);
}

function summarize(cases: EvalCase[], spent: number, stopped: boolean) {
  const rows = readRows().filter((r) => cases.some((c) => c.id === r.prompt_id));
  const ok = rows.filter((r) => r.status === "ok");
  console.log(`\n${rows.length} exécutions notées${stopped ? " (arrêt : budget atteint)" : ""} · coût total ${spent.toFixed(3)} $`);
  for (const m of METRICS) {
    const pass = ok.filter((r) => r.grade[m.id] === 1).length;
    const [a, b] = wilson(pass, ok.length);
    console.log(`  ${m.label.padEnd(16)} ${pass}/${ok.length} (${Math.round((pass / Math.max(1, ok.length)) * 100)} %, IC 95 % ${Math.round(a * 100)}–${Math.round(b * 100)} %)`);
  }
  const perUse = new Map<string, { n: number; cost: number; inTok: number; outTok: number; lat: number }>();
  for (const r of rows)
    for (const k of r.meta.calls) {
      const s = perUse.get(k.useCase) ?? { n: 0, cost: 0, inTok: 0, outTok: 0, lat: 0 };
      perUse.set(k.useCase, { n: s.n + 1, cost: s.cost + k.cost_usd, inTok: s.inTok + k.usage.input_tokens, outTok: s.outTok + k.usage.output_tokens, lat: s.lat + k.latency_s });
    }
  for (const [u, s] of perUse)
    console.log(`  ${u.padEnd(12)} ${s.n} appels · ${(s.cost / s.n).toFixed(4)} $/appel · ${Math.round(s.inTok / s.n)} tokens entrée, ${Math.round(s.outTok / s.n)} sortie · ${(s.lat / s.n).toFixed(1)} s`);
  writeReviewSheet(rows);
  console.log(`\nFiche de relecture : evals/ai/relecture/${args.variant}.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
