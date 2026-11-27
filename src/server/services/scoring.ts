import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { aiBatch, creator, creatorScore, organization, organizationSettings, product } from "@/server/db/schema";
import { collectScoringBatch, scoreNow, shouldUseBatch, submitScoringBatch, type ScoreRequest, type ScoreResult } from "@/server/ai/scoring";
import { enqueue } from "@/server/jobs";
import { NotFoundError, orgWhere, type OrgScope } from "./scope";

async function brandOf(scope: OrgScope) {
  const [row] = await db
    .select({ name: organization.name, description: organizationSettings.brandDescription })
    .from(organization)
    .leftJoin(organizationSettings, eq(organizationSettings.organizationId, organization.id))
    .where(eq(organization.id, scope.orgId));
  return { name: row?.name ?? "La marque", description: row?.description ?? null };
}

async function buildRequests(scope: OrgScope, productId: string, creatorIds?: string[]): Promise<ScoreRequest[]> {
  const [p] = await db.select().from(product).where(orgWhere(product, scope, eq(product.id, productId)));
  if (!p) throw new NotFoundError("Produit");
  const creators = await db
    .select()
    .from(creator)
    .where(orgWhere(creator, scope, creatorIds ? inArray(creator.id, creatorIds) : undefined));
  const brand = await brandOf(scope);
  return creators.map((c) => ({
    key: `${c.id}:${p.id}`,
    creator: { ...c, audience: c.audience ?? null },
    product: { title: p.title, description: p.description, category: p.category, priceCents: p.priceCents, targetAudience: p.targetAudience },
    brand,
  }));
}

async function saveScores(scope: OrgScope, results: ScoreResult[]) {
  if (results.length === 0) return;
  // Re-check that every key belongs to this organization before writing.
  const creatorIds = [...new Set(results.map((r) => r.key.split(":")[0]!))];
  const own = new Set((await db.select({ id: creator.id }).from(creator).where(orgWhere(creator, scope, inArray(creator.id, creatorIds)))).map((r) => r.id));
  const rows = results
    .map((r) => {
      const [creatorId, productId] = r.key.split(":") as [string, string];
      return { r, creatorId, productId };
    })
    .filter((x) => own.has(x.creatorId))
    .map(({ r, creatorId, productId }) => ({
      organizationId: scope.orgId,
      creatorId,
      productId,
      score: r.score,
      heuristicScore: r.heuristicScore,
      explanation: r.explanation,
      strengths: r.strengths,
      risks: r.risks,
      source: r.source,
      model: r.model,
      scoredAt: new Date(),
    }));
  for (let i = 0; i < rows.length; i += 500) {
    await db
      .insert(creatorScore)
      .values(rows.slice(i, i + 500))
      .onConflictDoUpdate({
        target: [creatorScore.organizationId, creatorScore.creatorId, creatorScore.productId],
        set: {
          score: sql`excluded.score`,
          heuristicScore: sql`excluded.heuristic_score`,
          explanation: sql`excluded.explanation`,
          strengths: sql`excluded.strengths`,
          risks: sql`excluded.risks`,
          source: sql`excluded.source`,
          model: sql`excluded.model`,
          scoredAt: sql`excluded.scored_at`,
        },
      });
  }
}

export type ScoringOutcome = { mode: "sync"; scored: number } | { mode: "batch"; batchId: string; pending: number };

/**
 * Scores creators for a product. Small sets are scored immediately; large sets go through the
 * Anthropic Message Batches API (50 % cheaper). Heuristic scores are written right away in batch mode
 * so the UI is never empty, then replaced by AI scores when the batch ends.
 */
export async function scoreCreatorsForProduct(scope: OrgScope, productId: string, creatorIds?: string[]): Promise<ScoringOutcome> {
  const requests = await buildRequests(scope, productId, creatorIds);
  if (!shouldUseBatch(requests.length)) {
    await saveScores(scope, await scoreNow(requests));
    return { mode: "sync", scored: requests.length };
  }
  const { heuristicResult } = await import("@/server/ai/scoring");
  await saveScores(scope, requests.map(heuristicResult));
  const anthropicBatchId = await submitScoringBatch(requests);
  const [row] = await db
    .insert(aiBatch)
    .values({
      organizationId: scope.orgId,
      kind: "scoring",
      anthropicBatchId,
      requestCount: requests.length,
      payload: { productId, creatorIds: requests.map((r) => r.key.split(":")[0]) },
    })
    .returning({ id: aiBatch.id });
  await enqueue("poll-scoring-batch", { orgId: scope.orgId, aiBatchId: row!.id }, { delaySeconds: 60 });
  return { mode: "batch", batchId: row!.id, pending: requests.length };
}

/** Returns true when the batch is finished (results saved). */
export async function pollScoringBatch(scope: OrgScope, aiBatchId: string): Promise<boolean> {
  const [b] = await db.select().from(aiBatch).where(orgWhere(aiBatch, scope, eq(aiBatch.id, aiBatchId)));
  if (!b) throw new NotFoundError("Lot IA");
  if (b.status === "ended") return true;
  const payload = b.payload as { productId: string; creatorIds: string[] };
  const requests = await buildRequests(scope, payload.productId, payload.creatorIds);
  // Keep the original order so custom_id indexes match.
  const byCreator = new Map(requests.map((r) => [r.key.split(":")[0]!, r]));
  const ordered = payload.creatorIds.map((id) => byCreator.get(id)).filter((r): r is ScoreRequest => Boolean(r));
  const state = await collectScoringBatch(b.anthropicBatchId, ordered);
  if (!state.done) {
    await db.update(aiBatch).set({ status: "processing" }).where(eq(aiBatch.id, b.id));
    return false;
  }
  await saveScores(scope, state.results);
  await db.update(aiBatch).set({ status: "ended", completedAt: new Date() }).where(and(eq(aiBatch.id, b.id)));
  return true;
}

export async function pendingBatches(scope: OrgScope) {
  return db.select().from(aiBatch).where(orgWhere(aiBatch, scope, inArray(aiBatch.status, ["submitted", "processing"])));
}
