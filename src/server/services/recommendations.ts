import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { createElement } from "react";
import { db } from "@/server/db/client";
import { affiliateOrder, collaboration, creator, member, organization, organizationSettings, recommendation, user, weeklyDigest } from "@/server/db/schema";
import { writeWeeklyNarrative } from "@/server/ai/recommendations";
import { formatEuros, formatPercent } from "@/server/domain/money";
import { generateRecommendations, type CollaborationStats } from "@/server/domain/recommendations";
import { weekLabel, weekOf } from "@/server/domain/week";
import { sendEmail } from "@/server/email/send";
import { WeeklyReportEmail } from "@/server/email/templates/weekly-report";
import { env } from "@/server/env";
import { kpis, topCreators } from "./analytics";
import { moveCollaboration, sendFollowUpNow, updateCommission } from "./pipeline";
import { NotFoundError, orgWhere, UserError, type OrgContext, type OrgScope } from "./scope";

const DAY = 86_400_000;

export async function collaborationStats(scope: OrgScope, now: Date): Promise<CollaborationStats[]> {
  // Raw SQL fragments need ISO strings (postgres-js does not serialize Date inside sql``).
  const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`;
  const d7 = ts(new Date(now.getTime() - 7 * DAY));
  const d14 = ts(new Date(now.getTime() - 14 * DAY));
  const d28 = ts(new Date(now.getTime() - 28 * DAY));
  const orders = db
    .select({
      collaborationId: affiliateOrder.collaborationId,
      gmv7: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}) filter (where ${affiliateOrder.orderedAt} >= ${d7}),0)`.as("gmv7"),
      gmvPrev7: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}) filter (where ${affiliateOrder.orderedAt} >= ${d14} and ${affiliateOrder.orderedAt} < ${d7}),0)`.as("gmv_prev7"),
      gmv28: sql<number>`coalesce(sum(${affiliateOrder.gmvCents}) filter (where ${affiliateOrder.orderedAt} >= ${d28}),0)`.as("gmv28"),
      orders28: sql<number>`count(*) filter (where ${affiliateOrder.orderedAt} >= ${d28})`.as("orders28"),
    })
    .from(affiliateOrder)
    .where(orgWhere(affiliateOrder, scope, sql`${affiliateOrder.status} <> 'cancelled'`, sql`${affiliateOrder.orderedAt} <= ${ts(now)}`))
    .groupBy(affiliateOrder.collaborationId)
    .as("o");

  const rows = await db
    .select({
      c: collaboration,
      handle: creator.handle,
      gmv7: orders.gmv7,
      gmvPrev7: orders.gmvPrev7,
      gmv28: orders.gmv28,
      orders28: orders.orders28,
    })
    .from(collaboration)
    .innerJoin(creator, eq(creator.id, collaboration.creatorId))
    .leftJoin(orders, eq(orders.collaborationId, collaboration.id))
    .where(orgWhere(collaboration, scope, inArray(collaboration.stage, ["accepted", "sample_sent", "video_posted", "generating_sales"])));

  return rows.map((r) => ({
    collaborationId: r.c.id,
    creatorId: r.c.creatorId,
    handle: r.handle,
    stage: r.c.stage,
    commissionBps: r.c.commissionBps,
    respondedAt: r.c.respondedAt,
    sampleSentAt: r.c.sampleSentAt,
    videoPostedAt: r.c.videoPostedAt,
    lastSaleAt: r.c.lastSaleAt,
    gmv7dCents: Number(r.gmv7 ?? 0),
    gmvPrev7dCents: Number(r.gmvPrev7 ?? 0),
    gmv28dCents: Number(r.gmv28 ?? 0),
    orders28d: Number(r.orders28 ?? 0),
    totalGmvCents: r.c.gmvCents,
  }));
}

/** Monday job: rules → AI narrative → stored recommendations → e-mail report to owners & admins. */
export async function generateWeeklyRecommendations(scope: OrgScope, now: Date, opts: { sendEmail?: boolean } = {}) {
  const week = weekOf(now);
  const [org] = await db
    .select({ name: organization.name, weeklyReportEnabled: organizationSettings.weeklyReportEnabled })
    .from(organization)
    .leftJoin(organizationSettings, eq(organizationSettings.organizationId, organization.id))
    .where(eq(organization.id, scope.orgId));
  if (!org) throw new NotFoundError("Marque");

  const candidates = generateRecommendations(await collaborationStats(scope, now), now);
  const k7 = await kpis(scope, 7, now);
  const kpiLabels: Record<string, string> = {
    "GMV 7 jours": formatEuros(k7.gmvCents),
    "GMV semaine précédente": formatEuros(k7.gmvPrevCents),
    "Commandes 7 jours": String(k7.orders),
    "Commissions 7 jours": formatEuros(k7.commissionCents),
    "Créateurs ayant vendu": String(k7.activeCreators),
    "Taux d’acceptation": k7.acceptanceRate === null ? "—" : formatPercent(k7.acceptanceRate),
  };
  const narrative = await writeWeeklyNarrative({
    brandName: org.name,
    weekLabel: weekLabel(week),
    kpis: kpiLabels,
    recommendations: candidates.map((c) => ({ id: c.collaborationId, kind: c.kind, title: c.title, rationale: c.rationale, facts: c.facts })),
  });

  await db.transaction(async (tx) => {
    // Upsert this week's recommendations so ids stay stable while a user is acting on them.
    // Applied/dismissed ones are kept as history and never re-opened; stale open ones are removed.
    const existing = await tx
      .select({ id: recommendation.id, collaborationId: recommendation.collaborationId, kind: recommendation.kind, status: recommendation.status })
      .from(recommendation)
      .where(orgWhere(recommendation, scope, eq(recommendation.weekOf, week)));
    const byKey = new Map(existing.map((r) => [`${r.kind}:${r.collaborationId}`, r]));
    const keep = new Set<string>();
    for (const c of candidates) {
      const key = `${c.kind}:${c.collaborationId}`;
      const prev = byKey.get(key);
      if (prev && prev.status !== "open") continue;
      const values = {
        creatorId: c.creatorId,
        title: c.title,
        rationale: narrative.rationales.get(c.collaborationId) ?? c.rationale,
        suggestedCommissionBps: c.suggestedCommissionBps ?? null,
        priority: c.priority,
        source: narrative.rationales.has(c.collaborationId) ? ("ai" as const) : ("heuristic" as const),
      };
      if (prev) {
        keep.add(prev.id);
        await tx.update(recommendation).set(values).where(orgWhere(recommendation, scope, eq(recommendation.id, prev.id)));
      } else {
        await tx.insert(recommendation).values({ organizationId: scope.orgId, weekOf: week, kind: c.kind, collaborationId: c.collaborationId, ...values });
      }
    }
    const stale = existing.filter((r) => r.status === "open" && !keep.has(r.id)).map((r) => r.id);
    if (stale.length) await tx.delete(recommendation).where(orgWhere(recommendation, scope, inArray(recommendation.id, stale)));
    await tx
      .insert(weeklyDigest)
      .values({ organizationId: scope.orgId, weekOf: week, summary: narrative.summary, source: narrative.source })
      .onConflictDoUpdate({ target: [weeklyDigest.organizationId, weeklyDigest.weekOf], set: { summary: narrative.summary, source: narrative.source } });
  });

  if (opts.sendEmail && org.weeklyReportEnabled !== false) {
    await sendWeeklyReport(scope, week, org.name, narrative.summary, kpiLabels, now);
  }
  return { week, count: candidates.length, source: narrative.source };
}

async function sendWeeklyReport(scope: OrgScope, week: string, brandName: string, summary: string, k: Record<string, string>, now: Date) {
  const [digest] = await db.select().from(weeklyDigest).where(orgWhere(weeklyDigest, scope, eq(weeklyDigest.weekOf, week)));
  if (digest?.emailedAt) return; // idempotent: one e-mail per week
  const recipients = await db
    .select({ email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.organizationId, scope.orgId), inArray(member.role, ["owner", "admin"])));
  if (recipients.length === 0) return;
  const recos = await listRecommendations(scope, week);
  const top = await topCreators(scope, 7, 5, now);
  await sendEmail({
    to: recipients.map((r) => r.email),
    tag: "weekly-report",
    subject: `Votre semaine TikTok Shop — ${brandName}`,
    react: createElement(WeeklyReportEmail, {
      brandName,
      weekLabel: weekLabel(week),
      summary,
      kpis: [
        { label: "Ventes 7 j", value: k["GMV 7 jours"] ?? "—" },
        { label: "Commandes", value: k["Commandes 7 jours"] ?? "—" },
        { label: "Commissions", value: k["Commissions 7 jours"] ?? "—" },
      ],
      recommendations: recos.slice(0, 6).map((r) => ({ title: r.title, rationale: r.rationale })),
      topCreators: top.map((t) => ({ handle: t.handle, gmv: formatEuros(t.gmvCents) })),
      dashboardUrl: `${env().APP_URL}/recommandations`,
    }),
  });
  await db.update(weeklyDigest).set({ emailedAt: new Date() }).where(orgWhere(weeklyDigest, scope, eq(weeklyDigest.weekOf, week)));
}

export async function latestWeek(scope: OrgScope): Promise<string | null> {
  const [r] = await db.select({ w: weeklyDigest.weekOf }).from(weeklyDigest).where(orgWhere(weeklyDigest, scope)).orderBy(desc(weeklyDigest.weekOf)).limit(1);
  return r?.w ?? null;
}

export async function getDigest(scope: OrgScope, week: string) {
  const [d] = await db.select().from(weeklyDigest).where(orgWhere(weeklyDigest, scope, eq(weeklyDigest.weekOf, week)));
  return d ?? null;
}

export async function listRecommendations(scope: OrgScope, week: string) {
  return db
    .select({
      id: recommendation.id,
      kind: recommendation.kind,
      title: recommendation.title,
      rationale: recommendation.rationale,
      status: recommendation.status,
      suggestedCommissionBps: recommendation.suggestedCommissionBps,
      priority: recommendation.priority,
      source: recommendation.source,
      collaborationId: recommendation.collaborationId,
      handle: creator.handle,
      avatarUrl: creator.avatarUrl,
      currentCommissionBps: collaboration.commissionBps,
      gmvCents: collaboration.gmvCents,
    })
    .from(recommendation)
    .leftJoin(creator, eq(creator.id, recommendation.creatorId))
    .leftJoin(collaboration, eq(collaboration.id, recommendation.collaborationId))
    .where(orgWhere(recommendation, scope, eq(recommendation.weekOf, week)))
    .orderBy(desc(recommendation.priority));
}

export async function applyRecommendation(ctx: OrgContext, id: string) {
  const [r] = await db.select().from(recommendation).where(orgWhere(recommendation, ctx, eq(recommendation.id, id)));
  if (!r) throw new NotFoundError("Recommandation");
  if (r.status !== "open") throw new UserError("Cette recommandation a déjà été traitée.");
  if (!r.collaborationId) throw new UserError("Collaboration introuvable.");
  if (r.kind === "raise_commission" && r.suggestedCommissionBps) await updateCommission(ctx, r.collaborationId, r.suggestedCommissionBps);
  else if (r.kind === "follow_up") await sendFollowUpNow(ctx, r.collaborationId);
  else if (r.kind === "stop") await moveCollaboration(ctx, r.collaborationId, "stopped");
  await db
    .update(recommendation)
    .set({ status: "applied", resolvedAt: new Date(), resolvedByUserId: ctx.userId })
    .where(orgWhere(recommendation, ctx, eq(recommendation.id, id)));
}

export async function dismissRecommendation(ctx: OrgContext, id: string) {
  const res = await db
    .update(recommendation)
    .set({ status: "dismissed", resolvedAt: new Date(), resolvedByUserId: ctx.userId })
    .where(orgWhere(recommendation, ctx, eq(recommendation.id, id), eq(recommendation.status, "open")))
    .returning({ id: recommendation.id });
  if (res.length === 0) throw new NotFoundError("Recommandation");
}
