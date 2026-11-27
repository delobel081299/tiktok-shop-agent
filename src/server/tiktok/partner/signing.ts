import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * TikTok Shop Open API request signature (API v2, "202309"+ versions).
 * sign = hex(HMAC-SHA256(app_secret, app_secret + path + sorted(k+v) + body + app_secret))
 * Query params `sign` and `access_token` are excluded; the body is omitted for multipart requests.
 * Source: TikTok Shop Partner Center docs "Sign your API request" (+ EcomPHP/tiktokshop-php).
 * TODO(api-access): re-verify against the live doc page once Partner Center access is granted.
 */
export function signRequest(params: { path: string; query: Record<string, string>; body?: string; appSecret: string }): string {
  const keys = Object.keys(params.query)
    .filter((k) => k !== "sign" && k !== "access_token")
    .sort();
  const base = `${params.path}${keys.map((k) => `${k}${params.query[k]}`).join("")}${params.body ?? ""}`;
  const wrapped = `${params.appSecret}${base}${params.appSecret}`;
  return createHmac("sha256", params.appSecret).update(wrapped).digest("hex");
}

/**
 * Webhook signature: Authorization header = hex(HMAC-SHA256(app_secret, app_key + raw_body)).
 * TODO(api-access): confirm for EU apps.
 */
export function verifyWebhookSignature(params: { appKey: string; appSecret: string; rawBody: string; signature: string | null }): boolean {
  if (!params.signature) return false;
  const expected = createHmac("sha256", params.appSecret).update(params.appKey + params.rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(params.signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
