/**
 * User AI Config — per-user API keys, models, and base URLs for BYOK users.
 *
 * Users configure their own provider credentials from the Settings page.
 * Keys are encrypted at rest (AES-256-GCM, convex/secretCrypto.ts,
 * key from BYOK_ENCRYPTION_KEY env) and never returned to the client
 * (list() exposes only apiKeySet). Legacy plaintext keys still work
 * and are migrated on read (llm.ts) or next save.
 */

import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { encryptSecret } from "./secretCrypto";

/**
 * List all AI configs for the current user.
 */
export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("userAiConfig"),
      _creationTime: v.number(),
      provider: v.union(v.literal("anthropic"), v.literal("openai")),
      apiKeySet: v.boolean(),
      model: v.optional(v.string()),
      baseUrl: v.optional(v.string()),
    }),
  ),
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const configs = await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();

    return configs.map(c => ({
      _id: c._id,
      _creationTime: c._creationTime,
      provider: c.provider,
      apiKeySet: !!c.apiKey,
      model: c.model,
      baseUrl: c.baseUrl,
    }));
  },
});

/**
 * Save (upsert) an AI provider config. Action (not mutation) because
 * encryption needs a random IV. Fails closed if BYOK_ENCRYPTION_KEY
 * is unset rather than storing plaintext.
 */
export const save = action({
  args: {
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
    apiKey: v.string(),
    model: v.optional(v.string()),
    baseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<string> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const encrypted = await encryptSecret(args.apiKey);
    return await ctx.runMutation(internal.userAiConfig.upsert, {
      userId,
      provider: args.provider,
      apiKey: encrypted,
      model: args.model,
      baseUrl: args.baseUrl,
    });
  },
});

export const upsert = internalMutation({
  args: {
    userId: v.id("users"),
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
    apiKey: v.string(),
    model: v.optional(v.string()),
    baseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId_provider", q =>
        q.eq("userId", args.userId).eq("provider", args.provider),
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        apiKey: args.apiKey,
        model: args.model || undefined,
        baseUrl: args.baseUrl || undefined,
      });
      return existing._id;
    }
    return await ctx.db.insert("userAiConfig", {
      userId: args.userId,
      provider: args.provider,
      apiKey: args.apiKey,
      model: args.model || undefined,
      baseUrl: args.baseUrl || undefined,
    });
  },
});

/** Replace a legacy plaintext key with its encrypted form (migration). */
export const migrateKey = internalMutation({
  args: { id: v.id("userAiConfig"), apiKey: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { apiKey: args.apiKey });
  },
});

/**
 * Remove an AI provider config for the current user.
 */
export const remove = mutation({
  args: {
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId_provider", q =>
        q.eq("userId", userId).eq("provider", args.provider),
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

/**
 * Internal query: get a user's AI config for a specific provider.
 * Used by AI actions to fetch BYOK keys.
 */
export const getForUser = internalQuery({
  args: {
    userId: v.id("users"),
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId_provider", q =>
        q.eq("userId", args.userId).eq("provider", args.provider),
      )
      .unique();
  },
});

/**
 * Internal query: get all AI configs for a user.
 * Used by AI actions to determine which provider to use.
 */
export const listForUser = internalQuery({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("userAiConfig")
      .withIndex("by_userId", q => q.eq("userId", args.userId))
      .collect();
  },
});
