import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signRequest, verifyWebhookSignature } from "@/server/tiktok/partner/signing";

describe("TikTok Open API signing", () => {
  it("signs path + sorted params + body wrapped with the secret, excluding sign and access_token", () => {
    const secret = "s3cr3t";
    const sig = signRequest({
      path: "/product/202309/products/search",
      query: { timestamp: "1700000000", app_key: "abc", access_token: "tok", sign: "x", page_size: "20" },
      body: '{"status":"ACTIVATE"}',
      appSecret: secret,
    });
    const expected = createHmac("sha256", secret)
      .update(`${secret}/product/202309/products/searchapp_keyabcpage_size20timestamp1700000000{"status":"ACTIVATE"}${secret}`)
      .digest("hex");
    expect(sig).toBe(expected);
  });

  it("verifies webhook signatures in constant time", () => {
    const sig = createHmac("sha256", "sec").update("key" + '{"type":1}').digest("hex");
    expect(verifyWebhookSignature({ appKey: "key", appSecret: "sec", rawBody: '{"type":1}', signature: sig })).toBe(true);
    expect(verifyWebhookSignature({ appKey: "key", appSecret: "sec", rawBody: '{"type":2}', signature: sig })).toBe(false);
    expect(verifyWebhookSignature({ appKey: "key", appSecret: "sec", rawBody: "{}", signature: null })).toBe(false);
  });
});
