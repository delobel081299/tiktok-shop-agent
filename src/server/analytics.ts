import "server-only";
import { PostHog } from "posthog-node";
import { logger } from "./logger";

let client: PostHog | null | undefined;

function ph(): PostHog | null {
  if (client !== undefined) return client;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  client = key ? new PostHog(key, { host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://eu.i.posthog.com", flushAt: 1, flushInterval: 0 }) : null;
  return client;
}

/** Product analytics (PostHog EU). Only ids and counts — never creator or customer personal data. */
export async function track(event: string, distinctId: string, orgId: string, properties: Record<string, string | number | boolean> = {}) {
  const c = ph();
  if (!c) return;
  try {
    c.capture({ event, distinctId, properties: { ...properties, $groups: { organization: orgId } } });
    await c.flush();
  } catch (err) {
    logger.warn("PostHog capture failed", { err: String(err) });
  }
}
