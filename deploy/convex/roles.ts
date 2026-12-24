/**
 * Pure engagement-role rules (sprint 7), kept dependency-free so
 * they can be unit-tested without a Convex deployment.
 *
 * Roles: owner (full control incl. sharing/deleting), editor (edit
 * and generate), commenter (chat/comment only), viewer (read-only,
 * including export).
 */

export type EngagementRole = "owner" | "viewer" | "editor" | "commenter";
export type ShareRole = Exclude<EngagementRole, "owner">;

const ROLE_RANK: Record<EngagementRole, number> = {
  viewer: 1,
  commenter: 2,
  editor: 3,
  owner: 4,
};

/** Emails match case-insensitively; stored shares are normalised. */
export function normalizeEmail(email: string | undefined | null): string {
  return (email ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

/** Highest-privilege role from a list (duplicate shares, legacy rows). */
export function highestRole(
  roles: Array<EngagementRole | undefined | null>,
): EngagementRole | null {
  let best: EngagementRole | null = null;
  for (const role of roles) {
    if (!role) continue;
    if (!best || ROLE_RANK[role] > ROLE_RANK[best]) best = role;
  }
  return best;
}

export function canView(role: EngagementRole | null | undefined): boolean {
  return role != null;
}

export function canComment(role: EngagementRole | null | undefined): boolean {
  return role === "owner" || role === "editor" || role === "commenter";
}

export function canEdit(role: EngagementRole | null | undefined): boolean {
  return role === "owner" || role === "editor";
}

export function canManageShares(
  role: EngagementRole | null | undefined,
): boolean {
  return role === "owner";
}

/** Plain-language role descriptions for the share UI. */
export const ROLE_DESCRIPTIONS: Record<ShareRole, string> = {
  viewer: "Can view everything and export the deck. Cannot change anything.",
  commenter: "Can view, export and chat/comment. Cannot edit the work.",
  editor: "Can view, export, chat, edit and run generation/autopilot.",
};

/**
 * Candidate emails for share matching. Legacy accounts may have no
 * email on the users row (or a stale one); the password provider
 * stores the sign-in email as the auth account's providerAccountId.
 * Only email-shaped ids count (OAuth ids are opaque).
 */
export function candidateEmails(
  userEmail: string | undefined | null,
  providerAccountIds: Array<string | undefined | null>,
): string[] {
  const emails = new Set<string>();
  for (const raw of [userEmail, ...providerAccountIds]) {
    const email = normalizeEmail(raw);
    if (email && isValidEmail(email)) emails.add(email);
  }
  return [...emails];
}

/** Highest active role granted to any of the candidate emails. */
export function roleForEmails(
  shares: Array<{
    active?: boolean;
    sharedWithEmail?: string | null;
    role?: EngagementRole | null;
  }>,
  emails: string[],
): EngagementRole | null {
  const wanted = new Set(emails.map(normalizeEmail));
  return highestRole(
    shares
      .filter(
        share =>
          share.active && wanted.has(normalizeEmail(share.sharedWithEmail)),
      )
      .map(share => share.role),
  );
}
