import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { affiliateOrder, collaboration, creator, product } from "@/server/db/schema";
import { TZ } from "@/server/domain/week";
import { orgWhere, type OrgScope } from "./scope";

const DAY = 86_400_000;
const notCancelled = sql`${affiliateOrder.status} <> 'cancelled'`;

export interface Kpis {
  gmvCents: number;
  gmvPrevCents: number;
  orders: number;
  ordersPrev: number;
  commissionCents: number;
  activeCreators: number;
  acceptanceRate: number | null;
  invited: number;
  accepted: number;
}

export async function kpis(scope: OrgScope, days: number, now = new Date()): Promise<Kpis> {
  const from = new Date(now.getTime() - days * DAY);
  const prevFrom = new Date(now.getTime() - 2 * days * DAY);
  const [cur] = await db
    .select({
      gmv: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}),0)::bigint`,
      orders: sql<number>`count(*)::int`,
      commission: sql<number>`coalesce(sum(${affiliateOrder.commissionCents}),0)::bigint`,
      creators: sql<number>`count(distinct ${affiliateOrder.creatorId})::int`,
    })
    .from(affiliateOrder)
    .where(orgWhere(affiliateOrder, scope, notCancelled, gte(affiliateOrder.orderedAt, from), lt(affiliateOrder.orderedAt, now)));
  const [prev] = await db
    .select({ gmv: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}),0)::bigint`, orders: sql<number>`count(*)::int` })
    .from(affiliateOrder)
    .where(orgWhere(affiliateOrder, scope, notCancelled, gte(affiliateOrder.orderedAt, prevFrom), lt(affiliateOrder.orderedAt, from)));
  const [funnel] = await db
    .select({
      invited: sql<number>`count(*) filter (where ${collaboration.invitedAt} is not null)::int`,
      responded: sql<number>`count(*) filter (where ${collaboration.stage} in ('accepted','sample_sent','video_posted','generating_sales','declined'))::int`,
      accepted: sql<number>`count(*) filter (where ${collaboration.stage} in ('accepted','sample_sent','video_posted','generating_sales'))::int`,
      stoppedAfterAccept: sql<number>`count(*) filter (where ${collaboration.stage} = 'stopped' and ${collaboration.respondedAt} is not null)::int`,
    })
    .from(collaboration)
    .where(orgWhere(collaboration, scope));
  const invited = funnel?.invited ?? 0;
  const accepted = (funnel?.accepted ?? 0) + (funnel?.stoppedAfterAccept ?? 0);
  return {
    gmvCents: Number(cur?.gmv ?? 0),
    gmvPrevCents: Number(prev?.gmv ?? 0),
    orders: cur?.orders ?? 0,
    ordersPrev: prev?.orders ?? 0,
    commissionCents: Number(cur?.commission ?? 0),
    activeCreators: cur?.creators ?? 0,
    acceptanceRate: invited > 0 ? accepted / invited : null,
    invited,
    accepted,
  };
}

export async function dailySeries(scope: OrgScope, days: number, now = new Date()) {
  const from = new Date(now.getTime() - days * DAY);
  const rows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${affiliateOrder.orderedAt} at time zone ${TZ}), 'YYYY-MM-DD')`,
      gmv: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}),0)::bigint`,
      commission: sql<number>`coalesce(sum(${affiliateOrder.commissionCents}),0)::bigint`,
      orders: sql<number>`count(*)::int`,
    })
    .from(affiliateOrder)
    .where(orgWhere(affiliateOrder, scope, notCancelled, gte(affiliateOrder.orderedAt, from)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const out: { day: string; label: string; gmv: number; commission: number; orders: number }[] = [];
  const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: TZ });
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    const key = iso.format(d);
    const r = byDay.get(key);
    out.push({ day: key, label: fmt.format(d), gmv: Number(r?.gmv ?? 0) / 100, commission: Number(r?.commission ?? 0) / 100, orders: r?.orders ?? 0 });
  }
  return out;
}

export async function topCreators(scope: OrgScope, days: number, limit = 10, now = new Date()) {
  const from = new Date(now.getTime() - days * DAY);
  return db
    .select({
      creatorId: creator.id,
      handle: creator.handle,
      displayName: creator.displayName,
      avatarUrl: creator.avatarUrl,
      gmvCents: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}),0)::bigint`.mapWith(Number),
      orders: sql<number>`count(*)::int`,
      commissionCents: sql<number>`coalesce(sum(${affiliateOrder.commissionCents}),0)::bigint`.mapWith(Number),
    })
    .from(affiliateOrder)
    .innerJoin(creator, and(eq(creator.id, affiliateOrder.creatorId), eq(creator.organizationId, scope.orgId)))
    .where(orgWhere(affiliateOrder, scope, notCancelled, gte(affiliateOrder.orderedAt, from)))
    .groupBy(creator.id)
    .orderBy(desc(sql`sum(${affiliateOrder.gmvCents})`))
    .limit(limit);
}

export async function productPerformance(scope: OrgScope, days: number, now = new Date()) {
  const from = new Date(now.getTime() - days * DAY);
  return db
    .select({
      productId: product.id,
      title: product.title,
      imageUrl: product.imageUrl,
      gmvCents: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}),0)::bigint`.mapWith(Number),
      orders: sql<number>`count(*)::int`,
      units: sql<number>`coalesce(sum(${affiliateOrder.quantity}),0)::int`,
      commissionCents: sql<number>`coalesce(sum(${affiliateOrder.commissionCents}),0)::bigint`.mapWith(Number),
      creators: sql<number>`count(distinct ${affiliateOrder.creatorId})::int`,
    })
    .from(affiliateOrder)
    .innerJoin(product, and(eq(product.id, affiliateOrder.productId), eq(product.organizationId, scope.orgId)))
    .where(orgWhere(affiliateOrder, scope, notCancelled, gte(affiliateOrder.orderedAt, from)))
    .groupBy(product.id)
    .orderBy(desc(sql`sum(${affiliateOrder.gmvCents})`));
}

export async function funnel(scope: OrgScope) {
  const rows = await db
    .select({ stage: collaboration.stage, n: sql<number>`count(*)::int` })
    .from(collaboration)
    .where(orgWhere(collaboration, scope))
    .groupBy(collaboration.stage);
  return Object.fromEntries(rows.map((r) => [r.stage, r.n])) as Record<string, number>;
}
