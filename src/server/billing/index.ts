/**
 * Billing — placeholder. Stripe comes later; the schema already has the columns
 * (organization_settings.plan, stripe_customer_id, stripe_subscription_id, trial_ends_at).
 *
 * Planned:
 *  - Plans: "starter" 99 €/mois, "pro" 149 €/mois (Stripe Prices, EUR, TVA via Stripe Tax).
 *  - createCheckoutSession(ctx, plan) → Stripe Checkout (mode "subscription", customer per organization).
 *  - createPortalSession(ctx) → Stripe Billing Portal.
 *  - POST /api/webhooks/stripe → checkout.session.completed / customer.subscription.updated|deleted
 *    → update organization_settings.plan.
 *  - Gate: hasActivePlan(ctx) checked before sending campaigns once the trial is over.
 */
export type Plan = "trial" | "starter" | "pro";

export function hasActivePlan(settings: { plan: string; trialEndsAt: Date | null }): boolean {
  if (settings.plan !== "trial") return true;
  return !settings.trialEndsAt || settings.trialEndsAt.getTime() > Date.now();
}
