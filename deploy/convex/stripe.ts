import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalMutation } from "./_generated/server";
import { recordEvent } from "./analytics";
import { isPaidStatus, resolveSiteUrl } from "./billing";
import { PLAN_LIMITS } from "./subscriptions";

declare const process: { env: Record<string, string | undefined> };

// ─── Helpers ──────────────────────────────────────────────────

function stripeKey(): string {
  const key = process.env.STRIPE_RESTRICTED_KEY;
  if (!key) throw new Error("STRIPE_RESTRICTED_KEY not set");
  return key;
}

async function stripeFetch(
  path: string,
  body?: Record<string, string>,
  method = "POST",
): Promise<unknown> {
  const resp = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body
      ? Object.entries(body)
          .map(
            ([k, val]) => `${encodeURIComponent(k)}=${encodeURIComponent(val)}`,
          )
          .join("&")
      : undefined,
  });

  const data = await resp.json();
  if (!resp.ok) {
    console.error("Stripe error:", JSON.stringify(data));
    throw new Error(
      `Stripe API error: ${(data as { error?: { message?: string } }).error?.message ?? resp.statusText}`,
    );
  }
  return data;
}

// ─── Actions ──────────────────────────────────────────────────

/** Create a Stripe Checkout session for a plan. */
export const createCheckout = action({
  args: {
    plan: v.union(v.literal("starter"), v.literal("premium")),
  },
  handler: async (ctx, { plan }): Promise<{ url: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const user = await ctx.runQuery(internal.auth.internalCurrentUser, {});
    const email = user?.email ?? undefined;

    // Find or create Stripe customer
    const existingSub = await ctx.runQuery(
      internal.stripe.internalGetSubscription,
      { userId },
    );
    // Already paying: sending them through Checkout again would
    // create a second subscription. Direct them to the portal.
    if (
      existingSub &&
      existingSub.plan !== "free" &&
      isPaidStatus(existingSub.status)
    ) {
      throw new Error(
        "ALREADY_SUBSCRIBED: manage your subscription from Settings",
      );
    }
    let customerId = existingSub?.stripeCustomerId;

    if (!customerId) {
      const customer = (await stripeFetch("/customers", {
        ...(email ? { email } : {}),
        "metadata[convex_user_id]": userId,
      })) as { id: string };
      customerId = customer.id;
    }

    const siteUrl = resolveSiteUrl(process.env);
    // One paid plan: Founder at €49/month. "premium" is a legacy alias
    // and is normalised to the same Founder checkout. The amount is
    // set inline via price_data, so no Stripe Price ID/env var is
    // needed; existing Stripe keys and webhook secret still apply.
    const founderPlan = "starter" as const;
    void plan;
    const priceAmount = String(PLAN_LIMITS.starter.price);

    const session = (await stripeFetch("/checkout/sessions", {
      customer: customerId,
      mode: "subscription",
      "line_items[0][price_data][currency]": "eur",
      "line_items[0][price_data][unit_amount]": priceAmount,
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": "McKinsead Founder",
      "line_items[0][price_data][product_data][description]":
        "Cloud AI included, effectively unlimited strategy engagements, all 8 frameworks, board-ready deck export",
      "line_items[0][quantity]": "1",
      success_url: `${siteUrl}/dashboard?checkout=success`,
      client_reference_id: userId,
      allow_promotion_codes: "true",
      billing_address_collection: "auto",
      "customer_update[address]": "auto",
      "customer_update[name]": "auto",
      cancel_url: `${siteUrl}/dashboard?checkout=canceled`,
      "metadata[convex_user_id]": userId,
      "metadata[plan]": founderPlan,
      "subscription_data[metadata][convex_user_id]": userId,
      "subscription_data[metadata][plan]": founderPlan,
    })) as { url: string };

    // Record the Stripe customer ID only. The paid plan is activated
    // exclusively by the signed webhook (checkout.session.completed /
    // customer.subscription.*) once payment actually succeeds —
    // creating or cancelling a Checkout session grants nothing.
    await ctx.runMutation(internal.stripe.recordStripeCustomer, {
      userId,
      stripeCustomerId: customerId,
    });
    await ctx.runMutation(internal.analytics.record, {
      userId,
      event: "checkout_started",
      props: { plan: founderPlan },
    });

    return { url: session.url };
  },
});

/** Create a Stripe billing portal session so users can manage subscription. */
export const createPortal = action({
  args: {},
  handler: async (ctx): Promise<{ url: string } | null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const sub = await ctx.runQuery(internal.stripe.internalGetSubscription, {
      userId,
    });
    if (!sub?.stripeCustomerId) return null;

    const siteUrl = resolveSiteUrl(process.env);
    const session = (await stripeFetch("/billing_portal/sessions", {
      customer: sub.stripeCustomerId,
      return_url: `${siteUrl}/settings`,
    })) as { url: string };

    return { url: session.url };
  },
});

// ─── Internal queries/mutations (for use within actions) ──────

export const internalGetSubscription = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .first();
  },
});

/**
 * Remember a user's Stripe customer ID without touching their plan.
 * Used when a Checkout session is created; plan activation happens
 * only in the webhook handler after payment.
 */
export const recordStripeCustomer = internalMutation({
  args: {
    userId: v.id("users"),
    stripeCustomerId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", args.userId))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, {
        stripeCustomerId: args.stripeCustomerId,
      });
    } else {
      await ctx.db.insert("subscriptions", {
        userId: args.userId,
        plan: "free",
        mode: "cloud",
        stripeCustomerId: args.stripeCustomerId,
        status: "active",
        sessionsUsed: 0,
        sessionsLimit: PLAN_LIMITS.free.sessionsLimit,
      });
    }
  },
});

export const upsertSubscription = internalMutation({
  args: {
    userId: v.id("users"),
    plan: v.union(
      v.literal("free"),
      v.literal("starter"),
      v.literal("premium"),
    ),
    mode: v.union(v.literal("byok"), v.literal("cloud")),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("past_due"),
      v.literal("canceled"),
      v.literal("trialing"),
      v.literal("incomplete"),
    ),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", args.userId))
      .first();

    const limits = PLAN_LIMITS[args.plan];
    const wasPaid =
      existing !== null &&
      existing.plan !== "free" &&
      (existing.status === "active" || existing.status === "trialing");
    const nowPaid =
      args.plan !== "free" &&
      (args.status === "active" || args.status === "trialing");

    if (existing) {
      await ctx.db.patch(existing._id, {
        plan: args.plan,
        mode: args.mode,
        stripeCustomerId: args.stripeCustomerId ?? existing.stripeCustomerId,
        stripeSubscriptionId:
          args.stripeSubscriptionId ?? existing.stripeSubscriptionId,
        status: args.status,
        sessionsLimit: limits.sessionsLimit,
      });
    } else {
      await ctx.db.insert("subscriptions", {
        userId: args.userId,
        plan: args.plan,
        mode: args.mode,
        stripeCustomerId: args.stripeCustomerId,
        stripeSubscriptionId: args.stripeSubscriptionId,
        status: args.status,
        sessionsUsed: 0,
        sessionsLimit: limits.sessionsLimit,
      });
    }
    if (nowPaid && !wasPaid) {
      await recordEvent(ctx, {
        userId: args.userId,
        event: "subscription_activated",
        props: { plan: args.plan },
      });
    }
  },
});

export const upsertProfile = internalMutation({
  args: {
    userId: v.id("users"),
    onboardingComplete: v.boolean(),
    aiMode: v.union(v.literal("byok"), v.literal("cloud")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("userProfiles")
      .withIndex("by_userId", q => q.eq("userId", args.userId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        onboardingComplete: args.onboardingComplete,
        aiMode: args.aiMode,
      });
    } else {
      await ctx.db.insert("userProfiles", {
        userId: args.userId,
        onboardingComplete: args.onboardingComplete,
        aiMode: args.aiMode,
      });
    }
    if (args.onboardingComplete && !existing?.onboardingComplete) {
      await recordEvent(ctx, {
        userId: args.userId,
        event: "onboarding_completed",
        props: { mode: "paid" },
      });
    }
  },
});

// Need to import internalQuery for the internal query
import { internalQuery } from "./_generated/server";
