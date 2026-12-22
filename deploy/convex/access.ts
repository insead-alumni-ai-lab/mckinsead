/**
 * Engagement access control — shared by queries/mutations that operate
 * on an engagement's data (chat, shares, framework data, …).
 *
 * Access is granted to the engagement owner, or to a user with an
 * active share for the engagement (matched by email, as in
 * engagements.get). Callers decide which roles may perform an action.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export type EngagementRole = "owner" | "viewer" | "editor" | "commenter";

export interface EngagementAccess {
  userId: Id<"users">;
  engagement: Doc<"engagements">;
  role: EngagementRole;
}

/**
 * Resolve the current user's access to an engagement.
 * Returns null when unauthenticated, the engagement does not exist,
 * or the user is neither owner nor an active share recipient.
 */
export async function getEngagementAccess(
  ctx: QueryCtx | MutationCtx,
  engagementId: Id<"engagements">,
): Promise<EngagementAccess | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;

  const engagement = await ctx.db.get(engagementId);
  if (!engagement) return null;
  if (engagement.userId === userId) {
    return { userId, engagement, role: "owner" };
  }

  const user = await ctx.db.get(userId);
  const email = (user as Record<string, unknown> | null)?.email as
    | string
    | undefined;
  if (!email) return null;

  const share = await ctx.db
    .query("shares")
    .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
    .filter(q =>
      q.and(
        q.eq(q.field("sharedWithEmail"), email),
        q.eq(q.field("active"), true),
      ),
    )
    .first();
  if (!share) return null;

  return { userId, engagement, role: share.role };
}

/**
 * Like getEngagementAccess, but throws unless the user has one of the
 * allowed roles. Use in mutations.
 */
export async function requireEngagementAccess(
  ctx: QueryCtx | MutationCtx,
  engagementId: Id<"engagements">,
  allowedRoles: EngagementRole[],
): Promise<EngagementAccess> {
  const access = await getEngagementAccess(ctx, engagementId);
  if (!access) throw new Error("Not authorized");
  if (!allowedRoles.includes(access.role)) {
    throw new Error("Not authorized");
  }
  return access;
}
