import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@/server/env";

/** Signed, short-lived OAuth `state` binding the TikTok authorization to an organization + user (CSRF-safe). */
const secret = () => env().BETTER_AUTH_SECRET ?? "dev-only-insecure-secret-change-me-please";

export function createOAuthState(orgId: string, userId: string, ttlMs = 15 * 60_000): string {
  const payload = Buffer.from(JSON.stringify({ o: orgId, u: userId, e: Date.now() + ttlMs, n: randomBytes(8).toString("hex") })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): { orgId: string; userId: string } | null {
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { o: string; u: string; e: number };
  if (Date.now() > data.e) return null;
  return { orgId: data.o, userId: data.u };
}
