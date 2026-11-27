import { describe, expect, it } from "vitest";
import {
  afterFollowUp,
  canTransition,
  decideFollowUp,
  InvalidTransitionError,
  transition,
  type CollaborationState,
  type FollowUpPolicy,
} from "@/server/domain/pipeline";

const policy: FollowUpPolicy = { followUpAfterDays: 3, maxFollowUps: 2, offerFreeSample: true };
const DAY = 86_400_000;
const t0 = new Date("2026-03-02T09:00:00Z");
const at = (days: number) => new Date(t0.getTime() + days * DAY);

const fresh: CollaborationState = {
  stage: "draft",
  invitedAt: null,
  respondedAt: null,
  sampleSentAt: null,
  videoPostedAt: null,
  firstSaleAt: null,
  stoppedAt: null,
  followUpCount: 0,
  lastFollowUpAt: null,
  nextFollowUpAt: null,
};

function apply(s: CollaborationState, patch: Partial<CollaborationState>): CollaborationState {
  return { ...s, ...patch };
}

describe("pipeline transitions", () => {
  it("follows the main track and allows forward skips", () => {
    expect(canTransition("draft", "invited")).toBe(true);
    expect(canTransition("invited", "accepted")).toBe(true);
    expect(canTransition("accepted", "video_posted")).toBe(true);
    expect(canTransition("sample_sent", "generating_sales")).toBe(true);
  });

  it("rejects backward moves, moves out of terminal stages and invalid shortcuts", () => {
    expect(canTransition("accepted", "invited")).toBe(false);
    expect(canTransition("declined", "accepted")).toBe(false);
    expect(canTransition("stopped", "invited")).toBe(false);
    expect(canTransition("draft", "accepted")).toBe(false);
    expect(canTransition("accepted", "declined")).toBe(false);
    expect(() => transition({ ...fresh, stage: "accepted" }, "invited", t0, policy)).toThrow(InvalidTransitionError);
  });

  it("allows stopping any active collaboration", () => {
    for (const s of ["draft", "invited", "accepted", "sample_sent", "video_posted", "generating_sales"] as const) {
      expect(canTransition(s, "stopped")).toBe(true);
    }
  });

  it("stamps dates and resets follow-ups on each stage change", () => {
    let s = apply(fresh, transition(fresh, "invited", t0, policy));
    expect(s.invitedAt).toEqual(t0);
    expect(s.nextFollowUpAt).toEqual(at(3));
    s = apply(s, { followUpCount: 1, lastFollowUpAt: at(3) });
    s = apply(s, transition(s, "accepted", at(4), policy));
    expect(s.followUpCount).toBe(0);
    expect(s.respondedAt).toEqual(at(4));
    expect(s.nextFollowUpAt).toEqual(at(6)); // brand reminder to ship sample
    s = apply(s, transition(s, "generating_sales", at(10), policy));
    expect(s.videoPostedAt).toEqual(at(10));
    expect(s.firstSaleAt).toEqual(at(10));
    expect(s.nextFollowUpAt).toBeNull();
  });
});

describe("automatic follow-ups", () => {
  it("follows up unanswered invitations twice, then expires them", () => {
    let s = apply(fresh, transition(fresh, "invited", t0, policy));
    expect(decideFollowUp(s, policy, at(2))).toEqual({ type: "none" });
    expect(decideFollowUp(s, policy, at(3))).toEqual({ type: "creator_follow_up", reason: "no_response", attempt: 1 });
    s = apply(s, afterFollowUp(s, policy, at(3)));
    expect(s.nextFollowUpAt).toEqual(at(6));
    expect(decideFollowUp(s, policy, at(5))).toEqual({ type: "none" });
    expect(decideFollowUp(s, policy, at(6))).toEqual({ type: "creator_follow_up", reason: "no_response", attempt: 2 });
    s = apply(s, afterFollowUp(s, policy, at(6)));
    expect(decideFollowUp(s, policy, at(9))).toEqual({ type: "expire" });
  });

  it("reminds the brand once to ship the sample", () => {
    let s = apply(fresh, transition(fresh, "invited", t0, policy));
    s = apply(s, transition(s, "accepted", at(1), policy));
    expect(decideFollowUp(s, policy, at(3))).toEqual({ type: "brand_reminder", reason: "ship_sample" });
    s = apply(s, afterFollowUp(s, policy, at(3)));
    expect(s.nextFollowUpAt).toBeNull();
    expect(decideFollowUp(s, policy, at(20))).toEqual({ type: "none" });
  });

  it("does not remind the brand when no free sample is offered", () => {
    const p = { ...policy, offerFreeSample: false };
    let s = apply(fresh, transition(fresh, "invited", t0, p));
    s = apply(s, transition(s, "accepted", at(1), p));
    expect(s.nextFollowUpAt).toBeNull();
  });

  it("chases the video weekly after the sample, at most twice", () => {
    let s = apply(fresh, transition(fresh, "invited", t0, policy));
    s = apply(s, transition(s, "sample_sent", at(2), policy));
    expect(decideFollowUp(s, policy, at(9))).toEqual({ type: "creator_follow_up", reason: "no_video", attempt: 1 });
    s = apply(s, afterFollowUp(s, policy, at(9)));
    expect(decideFollowUp(s, policy, at(16))).toMatchObject({ attempt: 2 });
    s = apply(s, afterFollowUp(s, policy, at(16)));
    expect(decideFollowUp(s, policy, at(60))).toEqual({ type: "none" });
  });

  it("never follows up on terminal or selling collaborations", () => {
    for (const stage of ["declined", "expired", "stopped", "generating_sales", "video_posted"] as const) {
      expect(decideFollowUp({ ...fresh, stage, invitedAt: t0 }, policy, at(100))).toEqual({ type: "none" });
    }
  });
});
