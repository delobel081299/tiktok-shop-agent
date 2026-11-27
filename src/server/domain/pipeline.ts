/**
 * Pipeline state machine for a creator collaboration.
 *
 *   draft → invited → accepted → sample_sent → video_posted → generating_sales
 *   invited → declined | expired ;  any active stage → stopped
 */
export const MAIN_TRACK = ["draft", "invited", "accepted", "sample_sent", "video_posted", "generating_sales"] as const;
export const TERMINAL = ["declined", "expired", "stopped"] as const;
export type Stage = (typeof MAIN_TRACK)[number] | (typeof TERMINAL)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  draft: "Brouillon",
  invited: "Invité",
  accepted: "Accepté",
  sample_sent: "Échantillon envoyé",
  video_posted: "Vidéo publiée",
  generating_sales: "Ventes",
  declined: "Refusé",
  expired: "Sans réponse",
  stopped: "Arrêté",
};

export const PIPELINE_COLUMNS: Stage[] = ["invited", "accepted", "sample_sent", "video_posted", "generating_sales"];

export const isTerminal = (s: Stage) => (TERMINAL as readonly string[]).includes(s);
const trackIndex = (s: Stage) => (MAIN_TRACK as readonly string[]).indexOf(s);

export function canTransition(from: Stage, to: Stage): boolean {
  if (from === to) return false;
  if (isTerminal(from)) return false;
  if (to === "stopped") return true;
  if (to === "declined" || to === "expired") return from === "invited";
  if (from === "draft") return to === "invited";
  // Forward moves on the main track may skip steps (e.g. sales detected before the video was synced).
  return trackIndex(to) > trackIndex(from);
}

export interface CollaborationState {
  stage: Stage;
  invitedAt: Date | null;
  respondedAt: Date | null;
  sampleSentAt: Date | null;
  videoPostedAt: Date | null;
  firstSaleAt: Date | null;
  stoppedAt: Date | null;
  followUpCount: number;
  lastFollowUpAt: Date | null;
  nextFollowUpAt: Date | null;
}

export interface FollowUpPolicy {
  followUpAfterDays: number; // invitation follow-up interval
  maxFollowUps: number;
  offerFreeSample: boolean;
}

export class InvalidTransitionError extends Error {
  constructor(
    public from: Stage,
    public to: Stage,
  ) {
    super(`Invalid pipeline transition ${from} → ${to}`);
  }
}

/** Returns the patch to apply when moving a collaboration to `to`. Throws on invalid moves. */
export function transition(
  state: CollaborationState,
  to: Stage,
  now: Date,
  policy: FollowUpPolicy,
): Partial<CollaborationState> & { stage: Stage } {
  if (!canTransition(state.stage, to)) throw new InvalidTransitionError(state.stage, to);
  const patch: Partial<CollaborationState> & { stage: Stage } = { stage: to, followUpCount: 0, lastFollowUpAt: null };
  switch (to) {
    case "invited":
      patch.invitedAt = now;
      break;
    case "accepted":
    case "declined":
      patch.respondedAt = state.respondedAt ?? now;
      break;
    case "sample_sent":
      patch.respondedAt = state.respondedAt ?? now;
      patch.sampleSentAt = now;
      break;
    case "video_posted":
      patch.respondedAt = state.respondedAt ?? now;
      patch.videoPostedAt = now;
      break;
    case "generating_sales":
      patch.respondedAt = state.respondedAt ?? now;
      patch.videoPostedAt = state.videoPostedAt ?? now;
      patch.firstSaleAt = state.firstSaleAt ?? now;
      break;
    case "stopped":
    case "expired":
      patch.stoppedAt = now;
      break;
  }
  const next = { ...state, ...patch };
  patch.nextFollowUpAt = nextFollowUpAt(next, policy);
  return patch;
}

const DAY = 24 * 60 * 60 * 1000;
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * DAY);

/** Brand must ship the sample this many days after acceptance before we remind them. */
export const SAMPLE_REMINDER_DAYS = 2;
/** Creator follow-up interval once the sample was received but no video is live. */
export const VIDEO_FOLLOW_UP_DAYS = 7;
export const MAX_VIDEO_FOLLOW_UPS = 2;

/** When the next automated follow-up is due for this collaboration (null = nothing scheduled). */
export function nextFollowUpAt(s: CollaborationState, policy: FollowUpPolicy): Date | null {
  const anchor = (base: Date | null) => s.lastFollowUpAt ?? base;
  switch (s.stage) {
    case "invited": {
      const a = anchor(s.invitedAt);
      // After the last follow-up we still wait one interval, then the invitation expires.
      return a ? addDays(a, policy.followUpAfterDays) : null;
    }
    case "accepted": {
      if (!policy.offerFreeSample || s.followUpCount >= 1) return null;
      return s.respondedAt ? addDays(s.respondedAt, SAMPLE_REMINDER_DAYS) : null;
    }
    case "sample_sent": {
      if (s.followUpCount >= MAX_VIDEO_FOLLOW_UPS) return null;
      const a = anchor(s.sampleSentAt);
      return a ? addDays(a, VIDEO_FOLLOW_UP_DAYS) : null;
    }
    default:
      return null;
  }
}

export type FollowUpAction =
  | { type: "none" }
  | { type: "creator_follow_up"; reason: "no_response" | "no_video"; attempt: number }
  | { type: "brand_reminder"; reason: "ship_sample" }
  | { type: "expire" };

/** Decides what the follow-up job should do now for a collaboration. Pure & deterministic. */
export function decideFollowUp(s: CollaborationState, policy: FollowUpPolicy, now: Date): FollowUpAction {
  const due = nextFollowUpAt(s, policy);
  if (!due || now < due) return { type: "none" };
  switch (s.stage) {
    case "invited":
      if (s.followUpCount >= policy.maxFollowUps) return { type: "expire" };
      return { type: "creator_follow_up", reason: "no_response", attempt: s.followUpCount + 1 };
    case "accepted":
      return { type: "brand_reminder", reason: "ship_sample" };
    case "sample_sent":
      return { type: "creator_follow_up", reason: "no_video", attempt: s.followUpCount + 1 };
    default:
      return { type: "none" };
  }
}

/** Patch to persist after a follow-up was performed. */
export function afterFollowUp(s: CollaborationState, policy: FollowUpPolicy, now: Date): Partial<CollaborationState> {
  const next: CollaborationState = { ...s, followUpCount: s.followUpCount + 1, lastFollowUpAt: now };
  return { followUpCount: next.followUpCount, lastFollowUpAt: now, nextFollowUpAt: nextFollowUpAt(next, policy) };
}
