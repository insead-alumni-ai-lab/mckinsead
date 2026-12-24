import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  type MutationCtx,
  query,
} from "./_generated/server";

declare const process: { env: Record<string, string | undefined> };

/**
 * GDPR data export: everything we hold about the signed-in user, as
 * JSON. Secrets are never exported: BYOK API keys and auth credentials
 * are redacted to their presence only.
 */
export const exportMyData = query({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const user = await ctx.db.get(userId);
    const engagements = await ctx.db
      .query("engagements")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();
    const engagementIds = new Set(engagements.map(e => e._id));
    const [frameworkData, sources, chatMessages, versions] = await Promise.all([
      ctx.db.query("frameworkData").collect(),
      ctx.db.query("engagementSources").collect(),
      ctx.db.query("chatMessages").collect(),
      ctx.db.query("engagementVersions").collect(),
    ]);
    const byEngagement = <T extends { engagementId: Id<"engagements"> }>(
      rows: T[],
    ) => rows.filter(r => engagementIds.has(r.engagementId));
    const aiConfigs = await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();
    return {
      exportedAt: new Date().toISOString(),
      account: user
        ? { name: user.name ?? null, email: user.email ?? null }
        : null,
      profile: await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect(),
      subscription: await ctx.db
        .query("subscriptions")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect(),
      preferences: await ctx.db
        .query("userPreferences")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect(),
      // Provider/model only: the API key itself is a secret and is
      // never returned, even to its owner.
      aiConfig: aiConfigs.map(c => ({
        provider: c.provider,
        model: c.model ?? null,
        baseUrl: c.baseUrl ?? null,
        apiKeyConfigured: Boolean(c.apiKey),
      })),
      engagements,
      frameworkData: byEngagement(frameworkData),
      sources: byEngagement(sources),
      chatMessages: byEngagement(chatMessages),
      versions: byEngagement(versions),
      sharesOwned: await ctx.db
        .query("shares")
        .filter(q => q.eq(q.field("ownerId"), userId))
        .collect(),
      promptLibrary: await ctx.db
        .query("promptLibrary")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect(),
      analyticsEvents: await ctx.db
        .query("analyticsEvents")
        .withIndex("by_userId", q => q.eq("userId", userId))
        .collect(),
    };
  },
});

export const internalStripeSubscriptionId = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .first();
    return sub?.stripeSubscriptionId ?? null;
  },
});

async function deleteAllUserData(ctx: MutationCtx, userId: Id<"users">) {
  const engagements = await ctx.db
    .query("engagements")
    .withIndex("by_userId", q => q.eq("userId", userId))
    .collect();
  for (const eng of engagements) {
    for (const table of [
      "frameworkData",
      "engagementSources",
      "chatMessages",
      "engagementVersions",
      "shares",
      "auditLog",
    ] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_engagementId", q => q.eq("engagementId", eng._id))
        .collect();
      for (const row of rows) await ctx.db.delete(row._id);
    }
    const reminders = await ctx.db
      .query("emailReminders")
      .filter(q => q.eq(q.field("engagementId"), eng._id))
      .collect();
    for (const row of reminders) await ctx.db.delete(row._id);
    await ctx.db.delete(eng._id);
  }
  // Shares on other people's engagements where this user is owner
  // (covered above) — nothing else references the user as guest
  // except by email, which the owner controls.
  for (const table of [
    "subscriptions",
    "userProfiles",
    "userAiConfig",
    "userPreferences",
    "promptLibrary",
    "gamification",
    "analyticsEvents",
    "auditLog",
    "emailReminders",
  ] as const) {
    const rows = await ctx.db
      .query(table)
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();
    for (const row of rows) await ctx.db.delete(row._id);
  }
  for (const table of ["authAccounts", "authSessions"] as const) {
    const rows = await ctx.db
      .query(table)
      .filter(q => q.eq(q.field("userId"), userId))
      .collect();
    for (const row of rows) await ctx.db.delete(row._id);
  }
  await ctx.db.delete(userId);
}

export const internalDeleteAccount = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await deleteAllUserData(ctx, userId);
    return { success: true };
  },
});

/**
 * Delete the account and all its data. Any live Stripe subscription
 * is cancelled first so a deleted account is never billed again; if
 * Stripe cannot be reached, deletion still proceeds (the subscription
 * can be cancelled in the Stripe dashboard) and the caller is told.
 */
export const deleteAccount = action({
  args: {},
  handler: async (
    ctx,
  ): Promise<{ success: boolean; stripeCancelled: boolean }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    let stripeCancelled = false;
    const stripeSubscriptionId = await ctx.runQuery(
      internal.users.internalStripeSubscriptionId,
      { userId },
    );
    const key = process.env.STRIPE_RESTRICTED_KEY;
    if (stripeSubscriptionId && key) {
      try {
        const resp = await fetch(
          `https://api.stripe.com/v1/subscriptions/${stripeSubscriptionId}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${key}` },
          },
        );
        stripeCancelled = resp.ok;
      } catch {
        stripeCancelled = false;
      }
    }
    await ctx.runMutation(internal.users.internalDeleteAccount, { userId });
    return { success: true, stripeCancelled };
  },
});
