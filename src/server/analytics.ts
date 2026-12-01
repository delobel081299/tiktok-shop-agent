// Server-side module (also used by the standalone worker, which runs outside Next.js, so it cannot import
// "server-only"). Never import it from a Client Component.
import { PostHog } from "posthog-node";
import { logger } from "./logger";

let client: PostHog | null | undefined;

function ph(): PostHog | null {
  if (client !== undefined) return client;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  client = key ? new PostHog(key, { host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com", flushAt: 1, flushInterval: 0 }) : null;
  return client;
}

/** Key journey events, so the beta funnel reads the same in every dashboard. */
export type AnalyticsEvent =
  | "signed_up"
  | "brand_created"
  | "shop_connected"
  | "creators_discovered"
  | "campaign_created"
  | "campaign_sent"
  | "collaboration_accepted"
  | "first_sale"
  | "recommendation_applied";

/** distinctId for events no person triggered (sync, webhooks, scheduled jobs). */
export const systemActor = (orgId: string) => `org:${orgId}`;

/** Product analytics (PostHog EU). Only ids and counts — never creator or customer personal data. */
export async function track(event: AnalyticsEvent, distinctId: string, orgId: string | null, properties: Record<string, string | number | boolean> = {}) {
  const c = ph();
  if (!c) return;
  try {
    c.capture({ event, distinctId, properties: orgId ? { ...properties, $groups: { organization: orgId } } : properties });
    await c.flush();
  } catch (err) {
    logger.warn("PostHog capture failed", { err: String(err) });
  }
}
