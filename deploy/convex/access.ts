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
import { candidateEmails, type EngagementRole, roleForEmails } from "./roles";

export type { EngagementRole } from "./roles";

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

  const emails = await getUserEmails(ctx, userId);
  if (emails.length === 0) return null;

  // Case-insensitive email match; if duplicate share rows exist
  // (legacy data), the highest-privilege active role wins.
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
    .collect();
  const role = roleForEmails(shares, emails);
  if (!role) return null;

  return { userId, engagement, role };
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

/**
 * Emails that identify this user for share matching: the users-row
 * email plus email-shaped auth account ids (legacy accounts may
 * only have the latter).
 */
export async function getUserEmails(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
): Promise<string[]> {
  const user = await ctx.db.get(userId);
  const accounts = await ctx.db
    .query("authAccounts")
    .filter(q => q.eq(q.field("userId"), userId))
    .collect();
  return candidateEmails(
    (user as Record<string, unknown> | null)?.email as string | undefined,
    accounts.map(
      account =>
        (account as Record<string, unknown>).providerAccountId as
          | string
          | undefined,
    ),
  );
}
