import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { shopConnection } from "@/server/db/schema";
import { env } from "@/server/env";
import { enqueue } from "@/server/jobs";
import { logger } from "@/server/logger";
import { verifyWebhookSignature } from "@/server/tiktok/partner/signing";

/**
 * TikTok Shop webhooks (Partner Center → Manage webhooks). Must answer 200 within ~3 s:
 * we only verify, then enqueue a sync for the shop. Delivery is at-least-once; the sync is idempotent.
 * TODO(api-access): confirm event types for EU apps (1 order status, 6 deauthorization, 33 affiliate IM, 56 sample status).
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const e = env();
  if (!e.TIKTOK_APP_KEY || !e.TIKTOK_APP_SECRET) return NextResponse.json({ ok: false }, { status: 503 });
  if (!verifyWebhookSignature({ appKey: e.TIKTOK_APP_KEY, appSecret: e.TIKTOK_APP_SECRET, rawBody: raw, signature: req.headers.get("authorization") })) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const evt = JSON.parse(raw) as { type?: number; shop_id?: string; tts_notification_id?: string };
  const [shop] = evt.shop_id
    ? await db.select().from(shopConnection).where(and(eq(shopConnection.externalShopId, evt.shop_id), eq(shopConnection.status, "active")))
    : [];
  if (!shop) return NextResponse.json({ ok: true });
  if (evt.type === 6) {
    await db.update(shopConnection).set({ status: "revoked", accessTokenEnc: null, refreshTokenEnc: null }).where(eq(shopConnection.id, shop.id));
  } else {
    await enqueue("sync-shop", { orgId: shop.organizationId }, { idempotencyKey: evt.tts_notification_id });
  }
  logger.info("TikTok webhook", { type: evt.type, shop: shop.id });
  return NextResponse.json({ ok: true });
}
