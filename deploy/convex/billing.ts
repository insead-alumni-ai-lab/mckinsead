// Pure billing logic (sprint 23): Stripe status mapping and site URL
// resolution, kept dependency-free so it is unit-testable and shared
// by the webhook, checkout and account deletion.

export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "canceled"
  | "trialing"
  | "incomplete";

/**
 * Map a Stripe subscription status to ours. Anything that is not
 * clearly paid (incomplete, incomplete_expired, unpaid, paused, or an
 * unknown value) must never map to "active": a failed first payment
 * would otherwise grant the Founder plan for free.
 */
export function mapStripeStatus(
  stripeStatus: string | undefined,
): SubscriptionStatus {
  switch (stripeStatus) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
      return "canceled";
    default:
      return "incomplete";
  }
}

/** Statuses that grant paid-plan access. */
export function isPaidStatus(status: string | undefined): boolean {
  return status === "active" || status === "trialing";
}

/**
 * Base URL for Stripe return links and emails. SITE_URL wins when set;
 * production fallback is the live domain, never localhost (a missing
 * env var must not send paying customers to localhost).
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined>,
): string {
  const configured = env.SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return "https://mckinsead.com";
}
