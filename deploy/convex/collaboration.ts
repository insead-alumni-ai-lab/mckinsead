/**
 * Team Collaboration & Sharing (sprint 7).
 *
 * The owner invites people by email with a role (viewer /
 * commenter / editor). Invite emails are sent via emailActions
 * when a provider is configured; otherwise the owner copies the
 * engagement link and sends it themselves. Access activates when the
 * recipient signs in with the invited email address (matched
 * case-insensitively in access.ts). Share tokens stay owner-only.
 */

import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getEngagementAccess, requireEngagementAccess } from "./access";
import { highestRole, isValidEmail, normalizeEmail } from "./roles";

const shareRole = v.union(
  v.literal("viewer"),
  v.literal("editor"),
  v.literal("commenter"),
);

/** Current user's role on an engagement, or null if no access. */
export const myRole = query({
  args: { engagementId: v.id("engagements") },
  returns: v.union(
    v.literal("owner"),
    v.literal("viewer"),
    v.literal("editor"),
    v.literal("commenter"),
    v.null(),
  ),
  handler: async (ctx, { engagementId }) => {
    const access = await getEngagementAccess(ctx, engagementId);
    return access?.role ?? null;
  },
});

/** List shares for an engagement. Owner only (tokens + emails). */
export const listShares = query({
  args: { engagementId: v.id("engagements") },
  handler: async (ctx, { engagementId }) => {
    const access = await getEngagementAccess(ctx, engagementId);
    if (!access || access.role !== "owner") return [];
    const shares = await ctx.db
      .query("shares")
      .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
      .collect();
    return shares
      .filter(share => share.active)
      .sort((a, b) => a.createdAt - b.createdAt);
  },
});

/**
 * Invite someone by email (owner only). Re-inviting the same
 * email updates their role instead of creating a duplicate.
 */
export const createShare = mutation({
  args: {
    engagementId: v.id("engagements"),
    role: shareRole,
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const access = await requireEngagementAccess(ctx, args.engagementId, [
      "owner",
    ]);
    const email = normalizeEmail(args.email);
    if (!isValidEmail(email)) {
      throw new Error("Enter a valid email address to invite.");
    }
    const owner = await ctx.db.get(access.userId);
    const ownerEmail = normalizeEmail(
      (owner as Record<string, unknown> | null)?.email as string | undefined,
    );
    if (email === ownerEmail) {
      throw new Error("You already own this engagement.");
    }

    const existing = await ctx.db
      .query("shares")
      .withIndex("by_engagementId", q =>
        q.eq("engagementId", args.engagementId),
      )
      .collect();
    const match = existing.find(
      share => normalizeEmail(share.sharedWithEmail) === email,
    );
    if (match) {
      await ctx.db.patch(match._id, {
        role: args.role,
        sharedWithEmail: email,
        active: true,
      });
      return match._id;
    }

    const token = Array.from({ length: 32 }, () =>
      "abcdefghijklmnopqrstuvwxyz0123456789".charAt(
        Math.floor(Math.random() * 36),
      ),
    ).join("");

    return await ctx.db.insert("shares", {
      engagementId: args.engagementId,
      ownerId: access.userId,
      sharedWithEmail: email,
      role: args.role,
      token,
      active: true,
      createdAt: Date.now(),
    });
  },
});

/** Change a share's role (owner only). */
export const updateShareRole = mutation({
  args: { id: v.id("shares"), role: shareRole },
  handler: async (ctx, { id, role }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const share = await ctx.db.get(id);
    if (!share || share.ownerId !== userId) throw new Error("Not authorized");
    await ctx.db.patch(id, { role, active: true });
  },
});

/** Revoke a share (owner only). Access ends immediately. */
export const revokeShare = mutation({
  args: { id: v.id("shares") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const share = await ctx.db.get(id);
    if (!share || share.ownerId !== userId) throw new Error("Not authorized");
    await ctx.db.patch(id, { active: false });
  },
});

/**
 * Engagements shared with the current user, with their role.
 * Matched by the signed-in email; own engagements excluded.
 */
export const sharedWithMe = query({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const user = await ctx.db.get(userId);
    const email = normalizeEmail(
      (user as Record<string, unknown> | null)?.email as string | undefined,
    );
    if (!email) return [];

    // by_sharedWithEmail only matches normalised rows; also scan
    // is avoided — new shares are stored normalised, and legacy
    // rows are matched via a collect on the index for this email
    // plus case variants are handled in access.ts per engagement.
    const shares = await ctx.db
      .query("shares")
      .withIndex("by_sharedWithEmail", q => q.eq("sharedWithEmail", email))
      .filter(q => q.eq(q.field("active"), true))
      .collect();

    const rolesByEngagement = new Map<string, typeof shares>();
    for (const share of shares) {
      const list = rolesByEngagement.get(share.engagementId) ?? [];
      list.push(share);
      rolesByEngagement.set(share.engagementId, list);
    }

    const results = [];
    for (const [engagementId, engagementShares] of rolesByEngagement) {
      const engagement = await ctx.db.get(
        engagementId as (typeof shares)[number]["engagementId"],
      );
      if (!engagement || engagement.userId === userId) continue;
      const role = highestRole(engagementShares.map(s => s.role));
      if (!role || role === "owner") continue;
      results.push({ engagement, role });
    }
    return results.sort(
      (a, b) => b.engagement._creationTime - a.engagement._creationTime,
    );
  },
});
