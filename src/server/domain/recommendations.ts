import type { Stage } from "./pipeline";
import { formatBps, formatEuros } from "./money";

export interface CollaborationStats {
  collaborationId: string;
  creatorId: string;
  handle: string;
  stage: Stage;
  commissionBps: number;
  respondedAt: Date | null;
  sampleSentAt: Date | null;
  videoPostedAt: Date | null;
  lastSaleAt: Date | null;
  gmv7dCents: number;
  gmvPrev7dCents: number;
  gmv28dCents: number;
  orders28d: number;
  totalGmvCents: number;
}

export type RecommendationKind = "raise_commission" | "follow_up" | "stop";

export interface RecommendationCandidate {
  kind: RecommendationKind;
  collaborationId: string;
  creatorId: string;
  handle: string;
  title: string;
  rationale: string;
  suggestedCommissionBps?: number;
  /** Higher = more important. */
  priority: number;
  /** Machine-readable facts handed to the AI to write a better rationale. */
  facts: Record<string, string | number>;
}

export const RULES = {
  /** Top performers: minimum GMV over 28 days to deserve a raise (cents). */
  raiseMinGmv28dCents: 20_000,
  /** Percentile (among sellers) a creator must reach to get a raise. */
  raisePercentile: 0.8,
  raiseStepBps: 300,
  maxCommissionBps: 3_000,
  /** No sale for this many days after having sold → creator is "asleep". */
  dormantAfterDays: 14,
  acceptedNoContentFollowUpDays: 7,
  sampleNoVideoFollowUpDays: 10,
  sampleNoVideoStopDays: 21,
  videoNoSalesStopDays: 28,
  acceptedNoContentStopDays: 30,
  maxPerKind: 10,
} as const;

const DAY = 86_400_000;
const daysSince = (d: Date | null, now: Date) => (d ? Math.floor((now.getTime() - d.getTime()) / DAY) : null);

/** Ids of the top (1 - p) share of sellers by 28-day GMV (at least one). */
function topSellerIds(stats: CollaborationStats[], p: number): Set<string> {
  const sellers = stats.filter((s) => s.gmv28dCents > 0).sort((a, b) => b.gmv28dCents - a.gmv28dCents);
  const k = Math.max(1, Math.ceil((1 - p) * sellers.length - 1e-9));
  return new Set(sellers.slice(0, k).map((s) => s.collaborationId));
}

/**
 * Weekly recommendation rules. Deterministic: the AI only rewrites rationales and the weekly summary.
 * One recommendation per collaboration at most ("stop" wins over "follow_up").
 */
export function generateRecommendations(stats: CollaborationStats[], now: Date): RecommendationCandidate[] {
  const out = new Map<string, RecommendationCandidate>();
  const top = topSellerIds(stats, RULES.raisePercentile);

  for (const s of stats) {
    if (s.stage === "draft" || s.stage === "invited" || s.stage === "declined" || s.stage === "expired" || s.stage === "stopped") continue;
    const sinceAccepted = daysSince(s.respondedAt, now);
    const sinceSample = daysSince(s.sampleSentAt, now);
    const sinceVideo = daysSince(s.videoPostedAt, now);
    const sinceSale = daysSince(s.lastSaleAt, now);

    // ── STOP ────────────────────────────────────────────────────────────────
    if (s.stage === "sample_sent" && sinceSample !== null && sinceSample >= RULES.sampleNoVideoStopDays) {
      out.set(s.collaborationId, {
        kind: "stop",
        ...pick(s),
        title: `Arrêter avec @${s.handle}`,
        rationale: `Échantillon reçu il y a ${sinceSample} jours, toujours aucune vidéo malgré les relances.`,
        priority: 50 + sinceSample,
        facts: { daysSinceSample: sinceSample },
      });
      continue;
    }
    if (s.stage === "video_posted" && sinceVideo !== null && sinceVideo >= RULES.videoNoSalesStopDays && s.orders28d === 0 && s.totalGmvCents === 0) {
      out.set(s.collaborationId, {
        kind: "stop",
        ...pick(s),
        title: `Arrêter avec @${s.handle}`,
        rationale: `Vidéo publiée il y a ${sinceVideo} jours sans aucune vente : l’audience ne convertit pas sur ce produit.`,
        priority: 40 + sinceVideo,
        facts: { daysSinceVideo: sinceVideo },
      });
      continue;
    }
    if (s.stage === "accepted" && sinceAccepted !== null && sinceAccepted >= RULES.acceptedNoContentStopDays) {
      out.set(s.collaborationId, {
        kind: "stop",
        ...pick(s),
        title: `Clore la collaboration avec @${s.handle}`,
        rationale: `Invitation acceptée il y a ${sinceAccepted} jours, sans échantillon ni contenu depuis.`,
        priority: 30 + sinceAccepted,
        facts: { daysSinceAccepted: sinceAccepted },
      });
      continue;
    }

    // ── RAISE COMMISSION ────────────────────────────────────────────────────
    if (s.stage === "generating_sales" && top.has(s.collaborationId) && s.gmv28dCents >= RULES.raiseMinGmv28dCents && s.commissionBps < RULES.maxCommissionBps && (sinceSale ?? 99) < 7) {
      const suggested = Math.min(RULES.maxCommissionBps, s.commissionBps + RULES.raiseStepBps);
      const growth = s.gmvPrev7dCents > 0 ? (s.gmv7dCents - s.gmvPrev7dCents) / s.gmvPrev7dCents : null;
      out.set(s.collaborationId, {
        kind: "raise_commission",
        ...pick(s),
        title: `Passer @${s.handle} de ${formatBps(s.commissionBps)} à ${formatBps(suggested)}`,
        rationale: `Parmi vos meilleurs créateurs : ${formatEuros(s.gmv28dCents)} de ventes sur 28 jours. Une commission plus haute sécurise la relation et l’incite à republier.`,
        suggestedCommissionBps: suggested,
        priority: 100 + Math.round(s.gmv28dCents / 10_000),
        facts: { gmv28d: formatEuros(s.gmv28dCents), gmv7d: formatEuros(s.gmv7dCents), growth7d: growth === null ? "n/a" : `${Math.round(growth * 100)} %` },
      });
      continue;
    }

    // ── FOLLOW UP ("asleep" or slow) ─────────────────────────────────────────
    if ((s.stage === "generating_sales" || s.stage === "video_posted") && s.totalGmvCents > 0 && sinceSale !== null && sinceSale >= RULES.dormantAfterDays) {
      out.set(s.collaborationId, {
        kind: "follow_up",
        ...pick(s),
        title: `Relancer @${s.handle}, ventes à l’arrêt`,
        rationale: `Aucune vente depuis ${sinceSale} jours alors que @${s.handle} a déjà généré ${formatEuros(s.totalGmvCents)}. Proposez une nouvelle vidéo ou un nouveau produit.`,
        priority: 20 + Math.round(s.totalGmvCents / 10_000),
        facts: { daysSinceLastSale: sinceSale, totalGmv: formatEuros(s.totalGmvCents) },
      });
      continue;
    }
    if (s.stage === "sample_sent" && sinceSample !== null && sinceSample >= RULES.sampleNoVideoFollowUpDays) {
      out.set(s.collaborationId, {
        kind: "follow_up",
        ...pick(s),
        title: `Relancer @${s.handle} pour la vidéo`,
        rationale: `Échantillon envoyé il y a ${sinceSample} jours, pas encore de vidéo publiée.`,
        priority: 10 + sinceSample,
        facts: { daysSinceSample: sinceSample },
      });
      continue;
    }
    if (s.stage === "accepted" && sinceAccepted !== null && sinceAccepted >= RULES.acceptedNoContentFollowUpDays) {
      out.set(s.collaborationId, {
        kind: "follow_up",
        ...pick(s),
        title: `Faire avancer la collaboration avec @${s.handle}`,
        rationale: `Invitation acceptée il y a ${sinceAccepted} jours : envoyez l’échantillon ou confirmez la date de publication.`,
        priority: 5 + sinceAccepted,
        facts: { daysSinceAccepted: sinceAccepted },
      });
    }
  }

  // Cap per kind, highest priority first.
  const byKind = new Map<RecommendationKind, RecommendationCandidate[]>();
  for (const c of out.values()) byKind.set(c.kind, [...(byKind.get(c.kind) ?? []), c]);
  return [...byKind.values()]
    .flatMap((list) => list.sort((a, b) => b.priority - a.priority).slice(0, RULES.maxPerKind))
    .sort((a, b) => b.priority - a.priority);
}

function pick(s: CollaborationStats) {
  return { collaborationId: s.collaborationId, creatorId: s.creatorId, handle: s.handle };
}
