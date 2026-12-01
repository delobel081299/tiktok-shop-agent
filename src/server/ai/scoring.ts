import type Anthropic from "@anthropic-ai/sdk";
import { scoringPrompt } from "@/prompts";
import { boundAiScore, heuristicScore, type ScoringCreator, type ScoringProduct } from "@/server/domain/scoring";
import { env } from "@/server/env";
import { aiModel, anthropic, isAiEnabled, jsonFormat, logAiFallback, mapLimit, structuredCall } from "./client";

export interface ScoreRequest {
  key: string; // `${creatorId}:${productId}`
  creator: ScoringCreator & { handle: string; bio: string | null; unitsSold30d: number };
  product: ScoringProduct;
  brand: { name: string; description: string | null };
}

export interface ScoreResult {
  key: string;
  score: number;
  heuristicScore: number;
  explanation: string;
  strengths: string[];
  risks: string[];
  source: "ai" | "heuristic";
  model: string | null;
}

function targetLabel(p: ScoringProduct) {
  const g = p.targetAudience?.gender;
  const gender = g === "female" ? "femmes" : g === "male" ? "hommes" : "mixte";
  return `${gender}${p.targetAudience?.ageRange ? `, ${p.targetAudience.ageRange} ans` : ""}`;
}

export function promptFor(r: ScoreRequest, anchor: number): string {
  return scoringPrompt.buildUserMessage({
    creator: {
      handle: r.creator.handle,
      bio: r.creator.bio,
      followerCount: r.creator.followerCount,
      categories: r.creator.categories,
      keywords: r.creator.keywords,
      gmv30dEuros: r.creator.gmv30dCents / 100,
      unitsSold30d: r.creator.unitsSold30d,
      avgViews: r.creator.avgViews,
      engagementRate: r.creator.engagementRate,
      videosPerWeek: r.creator.videosPerWeek,
      audience: r.creator.audience ?? null,
    },
    product: {
      title: r.product.title,
      description: r.product.description ?? null,
      category: r.product.category,
      priceEuros: r.product.priceCents / 100,
      target: targetLabel(r.product),
    },
    brand: r.brand,
    heuristicScore: anchor,
  });
}

export function heuristicResult(r: ScoreRequest): ScoreResult {
  const h = heuristicScore(r.creator, r.product);
  return { key: r.key, score: h.score, heuristicScore: h.score, explanation: h.explanation, strengths: h.strengths.slice(0, 3), risks: h.risks.slice(0, 2), source: "heuristic", model: null };
}

export function aiResult(r: ScoreRequest, out: scoringPrompt.Output): ScoreResult {
  const h = heuristicScore(r.creator, r.product);
  return {
    key: r.key,
    score: boundAiScore(out.score, h.score),
    heuristicScore: h.score,
    explanation: out.explanation.slice(0, 240),
    strengths: out.strengths.slice(0, 3),
    risks: out.risks.slice(0, 2),
    source: "ai",
    model: aiModel(),
  };
}

/** Synchronous scoring (small sets). Falls back to the heuristic per item on any AI failure. */
export async function scoreNow(requests: ScoreRequest[]): Promise<ScoreResult[]> {
  if (!isAiEnabled()) return requests.map(heuristicResult);
  return mapLimit(requests, 4, async (r) => {
    const anchor = heuristicScore(r.creator, r.product).score;
    try {
      const out = await structuredCall({ useCase: "scoring", system: scoringPrompt.SYSTEM, user: promptFor(r, anchor), schema: scoringPrompt.OutputSchema, maxTokens: 2000 });
      return aiResult(r, out);
    } catch (err) {
      logAiFallback("scoring", err);
      return heuristicResult(r);
    }
  });
}

export const shouldUseBatch = (count: number) => isAiEnabled() && count > env().AI_BATCH_THRESHOLD;

/** Submit a Message Batch (50 % cheaper, async). custom_id = index into `requests`. */
export async function submitScoringBatch(requests: ScoreRequest[]): Promise<string> {
  const format = jsonFormat(scoringPrompt.OutputSchema);
  const batch = await anthropic().messages.batches.create({
    requests: requests.map((r, i) => ({
      custom_id: `s${i}`,
      params: {
        model: aiModel(),
        max_tokens: 2000,
        system: [{ type: "text", text: scoringPrompt.SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: promptFor(r, heuristicScore(r.creator, r.product).score) }],
        output_config: { effort: env().ANTHROPIC_EFFORT, format },
      },
    })),
  });
  return batch.id;
}

export type BatchState = { done: false } | { done: true; results: ScoreResult[] };

/** Poll a batch; when ended, map results back (results arrive in any order → keyed by custom_id). */
export async function collectScoringBatch(batchId: string, requests: ScoreRequest[]): Promise<BatchState> {
  const client = anthropic();
  const batch = await client.messages.batches.retrieve(batchId);
  if (batch.processing_status !== "ended") return { done: false };
  const byIndex = new Map<number, ScoreResult>();
  for await (const item of await client.messages.batches.results(batchId)) {
    const idx = Number(item.custom_id.slice(1));
    const req = requests[idx];
    if (!req) continue;
    if (item.result.type !== "succeeded") continue;
    const msg: Anthropic.Message = item.result.message;
    const text = msg.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
    const parsed = text ? scoringPrompt.OutputSchema.safeParse(safeJson(text)) : null;
    if (msg.stop_reason !== "refusal" && parsed?.success) byIndex.set(idx, aiResult(req, parsed.data));
  }
  return { done: true, results: requests.map((r, i) => byIndex.get(i) ?? heuristicResult(r)) };
}

function safeJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
