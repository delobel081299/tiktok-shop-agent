import { and, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { creator, creatorScore } from "@/server/db/schema";
import type { CreatorSearchFilters, TikTokCreator } from "@/server/tiktok";
import { orgWhere, type OrgScope } from "./scope";
import { shopSession } from "./shops";

export type Creator = typeof creator.$inferSelect;

function toRow(scope: OrgScope, c: TikTokCreator) {
  // GDPR: only public fields returned by the API, aggregated audience, no contact data.
  return {
    organizationId: scope.orgId,
    externalId: c.externalId,
    handle: c.handle,
    displayName: c.displayName,
    avatarUrl: c.avatarUrl,
    bio: c.bio,
    followerCount: c.followerCount,
    categories: c.categories,
    keywords: c.keywords,
    gmv30dCents: c.gmv30dCents,
    unitsSold30d: c.unitsSold30d,
    avgViews: c.avgViews,
    engagementRate: c.engagementRate,
    videosPerWeek: c.videosPerWeek,
    audience: c.audience,
    lastFetchedAt: new Date(),
  };
}

/** Search creators on TikTok (marketplace API) and cache them for this brand. Returns cached rows. */
export async function discoverCreators(scope: OrgScope, filters: CreatorSearchFilters, maxResults = 100): Promise<Creator[]> {
  const { client, creds } = await shopSession(scope);
  const found: TikTokCreator[] = [];
  let cursor: string | null = null;
  do {
    const page = await client.searchCreators(creds, { ...filters, cursor, pageSize: 50 });
    found.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor && found.length < maxResults);
  const list = found.slice(0, maxResults);
  if (list.length === 0) return [];
  await db
    .insert(creator)
    .values(list.map((c) => toRow(scope, c)))
    .onConflictDoUpdate({
      target: [creator.organizationId, creator.externalId],
      set: {
        handle: sql`excluded.handle`,
        displayName: sql`excluded.display_name`,
        avatarUrl: sql`excluded.avatar_url`,
        bio: sql`excluded.bio`,
        followerCount: sql`excluded.follower_count`,
        categories: sql`excluded.categories`,
        keywords: sql`excluded.keywords`,
        gmv30dCents: sql`excluded.gmv_30d_cents`,
        unitsSold30d: sql`excluded.units_sold_30d`,
        avgViews: sql`excluded.avg_views`,
        engagementRate: sql`excluded.engagement_rate`,
        videosPerWeek: sql`excluded.videos_per_week`,
        audience: sql`excluded.audience`,
        lastFetchedAt: sql`excluded.last_fetched_at`,
      },
    });
  return db
    .select()
    .from(creator)
    .where(orgWhere(creator, scope, inArray(creator.externalId, list.map((c) => c.externalId))))
    .orderBy(desc(creator.gmv30dCents));
}

export interface CreatorListFilters {
  productId?: string | null;
  categories?: string[];
  q?: string;
  minGmvCents?: number;
  minFollowers?: number;
  maxFollowers?: number;
  minScore?: number;
}

export interface CreatorWithScore extends Creator {
  score: number | null;
  scoreExplanation: string | null;
  scoreStrengths: string[] | null;
  scoreRisks: string[] | null;
  scoreSource: "ai" | "heuristic" | null;
}

export async function listCreators(scope: OrgScope, f: CreatorListFilters = {}): Promise<CreatorWithScore[]> {
  const conds: (SQL | undefined)[] = [];
  if (f.categories?.length) conds.push(sql`${creator.categories} && ${sql.param(f.categories)}::text[]`);
  if (f.q) conds.push(or(ilike(creator.handle, `%${f.q}%`), ilike(creator.displayName, `%${f.q}%`), ilike(creator.bio, `%${f.q}%`)));
  if (f.minGmvCents) conds.push(gte(creator.gmv30dCents, f.minGmvCents));
  if (f.minFollowers) conds.push(gte(creator.followerCount, f.minFollowers));
  if (f.maxFollowers) conds.push(lte(creator.followerCount, f.maxFollowers));
  if (f.productId && f.minScore) conds.push(gte(creatorScore.score, f.minScore));

  const scoreJoin = f.productId
    ? and(eq(creatorScore.creatorId, creator.id), eq(creatorScore.productId, f.productId), eq(creatorScore.organizationId, scope.orgId))
    : sql`false`;

  const rows = await db
    .select({
      c: creator,
      score: creatorScore.score,
      scoreExplanation: creatorScore.explanation,
      scoreStrengths: creatorScore.strengths,
      scoreRisks: creatorScore.risks,
      scoreSource: creatorScore.source,
    })
    .from(creator)
    .leftJoin(creatorScore, scoreJoin)
    .where(orgWhere(creator, scope, ...conds))
    .orderBy(f.productId ? sql`${creatorScore.score} DESC NULLS LAST` : desc(creator.gmv30dCents), desc(creator.gmv30dCents))
    .limit(500);
  return rows.map((r) => ({ ...r.c, score: r.score, scoreExplanation: r.scoreExplanation, scoreStrengths: r.scoreStrengths, scoreRisks: r.scoreRisks, scoreSource: r.scoreSource }));
}

export async function getCreatorsByIds(scope: OrgScope, ids: string[]): Promise<Creator[]> {
  if (ids.length === 0) return [];
  return db.select().from(creator).where(orgWhere(creator, scope, inArray(creator.id, ids)));
}

export async function countCreators(scope: OrgScope): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(creator).where(orgWhere(creator, scope));
  return r?.n ?? 0;
}

/** All (creator, product) scores of the brand — used to pre-select creators in the campaign form. */
export async function listScores(scope: OrgScope) {
  return db
    .select({ creatorId: creatorScore.creatorId, productId: creatorScore.productId, score: creatorScore.score })
    .from(creatorScore)
    .where(orgWhere(creatorScore, scope));
}
