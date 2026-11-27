import { describe, expect, it } from "vitest";
import { generateRecommendations, RULES, type CollaborationStats } from "@/server/domain/recommendations";

const now = new Date("2026-03-30T07:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

let n = 0;
function stats(p: Partial<CollaborationStats>): CollaborationStats {
  n++;
  return {
    collaborationId: `c${n}`,
    creatorId: `cr${n}`,
    handle: `creator${n}`,
    stage: "generating_sales",
    commissionBps: 1500,
    respondedAt: daysAgo(40),
    sampleSentAt: daysAgo(38),
    videoPostedAt: daysAgo(30),
    lastSaleAt: daysAgo(1),
    gmv7dCents: 10_000,
    gmvPrev7dCents: 10_000,
    gmv28dCents: 40_000,
    orders28d: 12,
    totalGmvCents: 60_000,
    ...p,
  };
}

describe("weekly recommendations", () => {
  it("suggests raising the commission of top performers only", () => {
    const top = stats({ handle: "star", gmv28dCents: 500_000, gmv7dCents: 150_000 });
    const second = stats({ handle: "runner-up", gmv28dCents: 300_000 });
    const others = Array.from({ length: 13 }, () => stats({ gmv28dCents: 30_000 }));
    const recs = generateRecommendations([top, second, ...others], now);
    const raises = recs.filter((r) => r.kind === "raise_commission");
    // 15 sellers → top 20 % = 3 creators, but only those above the minimum GMV and in the top group
    expect(raises.map((r) => r.handle)).toEqual(["star", "runner-up", expect.any(String)]);
    expect(raises[0]).toMatchObject({ handle: "star", suggestedCommissionBps: 1800 });
    const small = generateRecommendations([stats({ gmv28dCents: 15_000 })], now);
    expect(small.filter((r) => r.kind === "raise_commission")).toHaveLength(0);
  });

  it("caps the suggested commission", () => {
    const recs = generateRecommendations([stats({ commissionBps: 2900, gmv28dCents: 900_000 })], now);
    expect(recs[0]?.suggestedCommissionBps).toBe(RULES.maxCommissionBps);
    expect(generateRecommendations([stats({ commissionBps: 3000, gmv28dCents: 900_000 })], now).filter((r) => r.kind === "raise_commission")).toHaveLength(0);
  });

  it("flags sleeping creators for a follow-up", () => {
    const recs = generateRecommendations([stats({ handle: "sleepy", lastSaleAt: daysAgo(20), gmv28dCents: 5_000, gmv7dCents: 0 })], now);
    expect(recs).toEqual([expect.objectContaining({ kind: "follow_up", handle: "sleepy" })]);
    expect(recs[0]?.rationale).toContain("20 jours");
  });

  it("recommends stopping creators who never posted after receiving a sample", () => {
    const recs = generateRecommendations(
      [stats({ stage: "sample_sent", sampleSentAt: daysAgo(25), videoPostedAt: null, lastSaleAt: null, gmv28dCents: 0, totalGmvCents: 0, orders28d: 0 })],
      now,
    );
    expect(recs[0]?.kind).toBe("stop");
  });

  it("follows up (not stops) a sample sent 12 days ago", () => {
    const recs = generateRecommendations(
      [stats({ stage: "sample_sent", sampleSentAt: daysAgo(12), videoPostedAt: null, lastSaleAt: null, gmv28dCents: 0, totalGmvCents: 0, orders28d: 0 })],
      now,
    );
    expect(recs[0]?.kind).toBe("follow_up");
  });

  it("recommends stopping videos that never converted", () => {
    const recs = generateRecommendations(
      [stats({ stage: "video_posted", videoPostedAt: daysAgo(30), lastSaleAt: null, gmv28dCents: 0, totalGmvCents: 0, orders28d: 0 })],
      now,
    );
    expect(recs[0]?.kind).toBe("stop");
  });

  it("ignores invitations and terminal stages, and emits one recommendation per collaboration", () => {
    const recs = generateRecommendations(
      [stats({ stage: "invited" }), stats({ stage: "declined" }), stats({ stage: "stopped" }), stats({ gmv28dCents: 800_000 })],
      now,
    );
    expect(recs).toHaveLength(1);
    expect(new Set(recs.map((r) => r.collaborationId)).size).toBe(recs.length);
  });

  it("caps each kind and sorts by priority", () => {
    const many = Array.from({ length: 25 }, (_, i) => stats({ lastSaleAt: daysAgo(15 + i), gmv28dCents: 1_000, gmv7dCents: 0 }));
    const recs = generateRecommendations(many, now);
    expect(recs.filter((r) => r.kind === "follow_up")).toHaveLength(RULES.maxPerKind);
    for (let i = 1; i < recs.length; i++) expect(recs[i - 1]!.priority).toBeGreaterThanOrEqual(recs[i]!.priority);
  });
});
