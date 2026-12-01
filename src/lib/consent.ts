/**
 * Cookie consent (CNIL): analytics (PostHog) only run after an explicit « Accepter ». Refusing is as easy as
 * accepting, the choice is kept 6 months, then asked again. Browser-only module.
 */
export type ConsentChoice = "accepted" | "refused";

const KEY = "shopagent:consent";
const MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000; // ~6 months
export const CONSENT_EVENT = "shopagent:consent";
export const CONSENT_OPEN_EVENT = "shopagent:consent-open";

/** Optional cookies exist only when an analytics key is configured at build time. */
export const analyticsConfigured = () => Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY);

export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const { choice, at } = JSON.parse(raw) as { choice: ConsentChoice; at: number };
    if (Date.now() - at > MAX_AGE_MS) return null;
    return choice === "accepted" || choice === "refused" ? choice : null;
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ choice, at: Date.now() }));
  } catch {
    // Private mode or blocked storage: the choice applies to this page view only.
  }
  window.dispatchEvent(new CustomEvent<ConsentChoice>(CONSENT_EVENT, { detail: choice }));
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}
