/**
 * Framework Data — CRUD operations for AI-generated framework outputs.
 *
 * Each engagement can have data for up to 8 frameworks (SWOT, PESTEL, etc.)
 * stored as JSON strings in the frameworkData table.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { requireEngagementAccess } from "./access";
import { mutation, query } from "./_generated/server";

// ─── Queries ──────────────────────────────────────────────────

/** Get all framework data for an engagement. */
export const listByEngagement = query({
  args: { engagementId: v.id("engagements") },
  handler: async (ctx, { engagementId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    // Verify ownership
    const eng = await ctx.db.get(engagementId);
    if (!eng || eng.userId !== userId) return [];

    return await ctx.db
      .query("frameworkData")
      .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
      .collect();
  },
});

/** Get framework data for a specific framework in an engagement. */
export const getByFramework = query({
  args: {
    engagementId: v.id("engagements"),
    framework: v.string(),
  },
  handler: async (ctx, { engagementId, framework }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const eng = await ctx.db.get(engagementId);
    if (!eng || eng.userId !== userId) return null;

    return await ctx.db
      .query("frameworkData")
      .withIndex("by_engagementId_framework", q =>
        q.eq("engagementId", engagementId).eq("framework", framework),
      )
      .unique();
  },
});

// ─── Mutations ────────────────────────────────────────────────

/** Save/update framework data (used after AI generation or manual edits). */
export const save = mutation({
  args: {
    engagementId: v.id("engagements"),
    framework: v.string(),
    data: v.string(),
    status: v.union(
      v.literal("empty"),
      v.literal("generating"),
      v.literal("done"),
      v.literal("error"),
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const eng = await ctx.db.get(args.engagementId);
    if (!eng || eng.userId !== userId) throw new Error("Not found");

    // Check if entry exists
    const existing = await ctx.db
      .query("frameworkData")
      .withIndex("by_engagementId_framework", q =>
        q.eq("engagementId", args.engagementId).eq("framework", args.framework),
      )
      .unique();

    const frameworkChanged = existing
      ? existing.data !== args.data
      : args.data !== "{}";
    if (frameworkChanged) {
      let approvedGates: unknown = [];
      try {
        approvedGates = JSON.parse(eng.gatesApproved ?? "[]");
      } catch {
        approvedGates = [];
      }
      if (Array.isArray(approvedGates)) {
        const remainingGates = approvedGates.filter(
          gate =>
            typeof gate === "string" && !["G3", "G4", "G5"].includes(gate),
        );
        if (remainingGates.length !== approvedGates.length) {
          const patch: { gatesApproved: string; stage?: string } = {
            gatesApproved: JSON.stringify(remainingGates),
          };
          if (
            approvedGates.includes("G3") &&
            ["analysis", "synthesis", "communication", "export"].includes(
              eng.stage,
            )
          ) {
            patch.stage = "hypothesis";
          }
          await ctx.db.patch(eng._id, patch);
        }
      }
    }

    if (existing) {
      await ctx.db.patch(existing._id, {
        data: args.data,
        status: args.status,
        error: args.error,
        generatedAt: args.status === "done" ? Date.now() : existing.generatedAt,
      });
      return existing._id;
    } else {
      return await ctx.db.insert("frameworkData", {
        engagementId: args.engagementId,
        framework: args.framework,
        data: args.data,
        status: args.status,
        error: args.error,
        generatedAt: args.status === "done" ? Date.now() : undefined,
      });
    }
  },
});

/** Mark a framework as generating (set status). */
export const setStatus = mutation({
  args: {
    engagementId: v.id("engagements"),
    framework: v.string(),
    status: v.union(
      v.literal("empty"),
      v.literal("generating"),
      v.literal("done"),
      v.literal("error"),
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Owner or editor only, consistent with save().
    await requireEngagementAccess(ctx, args.engagementId, [
      "owner",
      "editor",
    ]);

    const existing = await ctx.db
      .query("frameworkData")
      .withIndex("by_engagementId_framework", q =>
        q.eq("engagementId", args.engagementId).eq("framework", args.framework),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        status: args.status,
        error: args.error,
      });
    } else {
      await ctx.db.insert("frameworkData", {
        engagementId: args.engagementId,
        framework: args.framework,
        data: "{}",
        status: args.status,
        error: args.error,
      });
    }
  },
});

/** Initialize all 8 frameworks for a new engagement. */
export const initializeAll = mutation({
  args: { engagementId: v.id("engagements") },
  handler: async (ctx, { engagementId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const eng = await ctx.db.get(engagementId);
    if (!eng || eng.userId !== userId) throw new Error("Not found");

    const frameworks = [
      "swot",
      "pestel",
      "porter5",
      "bcg",
      "ansoff",
      "sipoc",
      "value_chain",
      "root_cause",
    ];

    for (const fw of frameworks) {
      const existing = await ctx.db
        .query("frameworkData")
        .withIndex("by_engagementId_framework", q =>
          q.eq("engagementId", engagementId).eq("framework", fw),
        )
        .unique();

      if (!existing) {
        await ctx.db.insert("frameworkData", {
          engagementId,
          framework: fw,
          data: "{}",
          status: "empty",
        });
      }
    }
  },
});
