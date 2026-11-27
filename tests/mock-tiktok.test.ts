import { describe, expect, it } from "vitest";
import { mockCreators, MOCK_SHOPS } from "@/server/tiktok/mock/data";
import { simulateInvitation, simulateOrders } from "@/server/tiktok/mock/client";

const DAY = 86_400_000;

describe("mock TikTok data", () => {
  it("has ~200 unique, deterministic French creators", () => {
    const a = mockCreators();
    expect(a).toHaveLength(200);
    expect(new Set(a.map((c) => c.handle)).size).toBe(200);
    expect(new Set(a.map((c) => c.externalId)).size).toBe(200);
    expect(a[17]).toEqual(mockCreators()[17]);
    for (const c of a) {
      expect(c.audience!.franceShare).toBeGreaterThanOrEqual(0.5);
      expect(c.categories.length).toBeGreaterThan(0);
    }
  });

  it("provides demo shops with catalogs", () => {
    expect(MOCK_SHOPS.length).toBeGreaterThanOrEqual(3);
    for (const s of MOCK_SHOPS) expect(s.products.length).toBeGreaterThan(4);
  });

  it("simulates realistic acceptance rates that grow with commission", () => {
    const shopId = "mock-lumiere-abc123";
    const creators = mockCreators();
    const rate = (bps: number) => {
      const t0 = 0;
      const sims = creators.map((c, i) =>
        simulateInvitation(
          { id: `inv${i}-${bps}`, shopId, collaborationId: "tc", creatorId: c.externalId, productIds: [`${shopId}-p1`], commissionBps: bps, message: null, offerFreeSample: true, followUps: 0, lastFollowUpAtMs: null, createdAtMs: t0 },
          t0 + 30 * DAY,
        ),
      );
      return sims.filter((s) => s.status === "accepted").length / sims.length;
    };
    const low = rate(1000);
    const high = rate(2500);
    expect(low).toBeGreaterThan(0.1);
    expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThan(0.95);
  });

  it("generates orders only after the video is posted, deterministically", () => {
    const shopId = "mock-lumiere-abc123";
    const creators = mockCreators().slice(0, 60);
    let total = 0;
    for (const [i, c] of creators.entries()) {
      const inv = { id: `inv-o-${i}`, shopId, collaborationId: "tc", creatorId: c.externalId, productIds: [`${shopId}-p1`, `${shopId}-p2`], commissionBps: 2000, message: null, offerFreeSample: true, followUps: 0, lastFollowUpAtMs: null, createdAtMs: 0 };
      const sim = simulateInvitation(inv, 40 * DAY);
      const orders = simulateOrders(inv, sim, 0, 40 * DAY);
      expect(orders).toEqual(simulateOrders(inv, sim, 0, 40 * DAY));
      for (const o of orders) expect(o.orderedAt.getTime()).toBeGreaterThanOrEqual(sim.videoPostedAt!);
      total += orders.length;
    }
    expect(total).toBeGreaterThan(20);
  });
});
