import { getAuthUserId } from "@convex-dev/auth/server";
import type { Id } from "./_generated/dataModel";
import { type MutationCtx, mutation, query } from "./_generated/server";
import { recordEvent } from "./analytics";

declare const process: { env: Record<string, string | undefined> };

// ─── Plan limits ──────────────────────────────────────────────
// Internal plan ids are unchanged (free/starter/premium) to avoid a data
// migration; user-facing names are Free trial / Founder (premium is a
// legacy alias of Founder). A "session" is one engagement created.
// Free trial: 3 engagements in total (enough to complete one full
// journey to a deck, with room to retry), cloud AI included.
// Founder: €49/month, 999 engagements/month (effectively unlimited).
export const PLAN_LIMITS = {
  free: { sessionsLimit: 3, price: 0 },
  starter: { sessionsLimit: 999, price: 4900 }, // Founder, €49 in cents
  premium: { sessionsLimit: 999, price: 4900 }, // legacy alias of Founder
} as const;

export const PLAN_DISPLAY_NAMES = {
  free: "Free trial",
  starter: "Founder",
  premium: "Founder",
} as const;

// ─── Queries ──────────────────────────────────────────────────

/** Get the current user's subscription (or null if none yet). */
export const current = query({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    // .first(), not .unique(): legacy accounts may hold duplicate
    // rows, and boot must not fail on them.
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .first();
    return sub;
  },
});

/** Get the current user's profile (onboarding state). */
export const profile = query({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .first();
    return profile;
  },
});

/** Get publishable key for client-side Stripe.js (if we ever need it). */
export const stripePublishableKey = query({
  args: {},
  handler: async () => {
    return process.env.STRIPE_PUBLISHABLE_KEY ?? null;
  },
});

// ─── Mutations ────────────────────────────────────────────────

async function startFreePlan(
  ctx: MutationCtx,
  userId: Id<"users">,
  mode: "byok" | "cloud",
) {
  // Create or update profile
  const existing = await ctx.db
    .query("userProfiles")
    .withIndex("by_userId", q => q.eq("userId", userId))
    .unique();

  const wasOnboarded = existing?.onboardingComplete ?? false;
  if (existing) {
    await ctx.db.patch(existing._id, {
      onboardingComplete: true,
      aiMode: mode,
    });
  } else {
    await ctx.db.insert("userProfiles", {
      userId,
      onboardingComplete: true,
      aiMode: mode,
    });
  }

  // Create free subscription
  const existingSub = await ctx.db
    .query("subscriptions")
    .withIndex("by_userId", q => q.eq("userId", userId))
    .unique();

  if (existingSub) {
    // Never silently downgrade a paid subscription: starting the
    // free trial must not cancel a Founder plan being paid for.
    // Paid users manage/cancel via the Stripe billing portal.
    const hasPaidPlan =
      existingSub.plan !== "free" &&
      (existingSub.status === "active" ||
        existingSub.status === "trialing" ||
        existingSub.status === "past_due");
    if (!hasPaidPlan) {
      await ctx.db.patch(existingSub._id, {
        plan: "free",
        mode,
        status: "active",
        sessionsLimit: PLAN_LIMITS.free.sessionsLimit,
      });
    }
  } else {
    await ctx.db.insert("subscriptions", {
      userId,
      plan: "free",
      mode,
      status: "active",
      sessionsUsed: 0,
      sessionsLimit: PLAN_LIMITS.free.sessionsLimit,
    });
  }

  if (!wasOnboarded) {
    await recordEvent(ctx, {
      userId,
      event: "onboarding_completed",
      props: { mode },
    });
  }
  return { success: true };
}

/** Complete onboarding with the free trial: cloud AI included, no API key needed. */
export const startFreeTrial = mutation({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    return await startFreePlan(ctx, userId, "cloud");
  },
});

/** Complete onboarding with your own API key (optional alternative to the trial). */
export const chooseBYOK = mutation({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    return await startFreePlan(ctx, userId, "byok");
  },
});

/** Increment session usage. Returns false if limit reached. */
export const useSession = mutation({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .unique();

    if (!sub) return { allowed: false, reason: "No subscription" };
    if (sub.status !== "active" && sub.status !== "trialing")
      return { allowed: false, reason: "Subscription not active" };
    if (sub.sessionsUsed >= sub.sessionsLimit) {
      return { allowed: false, reason: "Session limit reached" };
    }

    await ctx.db.patch(sub._id, { sessionsUsed: sub.sessionsUsed + 1 });
    return {
      allowed: true,
      remaining: sub.sessionsLimit - sub.sessionsUsed - 1,
    };
  },
});
