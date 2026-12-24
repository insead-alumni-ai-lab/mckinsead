/**
 * Email sending (sprint 22) — Resend HTTP API, honestly pluggable.
 *
 * Configured via Convex env: RESEND_API_KEY + EMAIL_FROM
 * (verified sender), SITE_URL for links. When unset, status
 * reports not configured, invites stay copy-link only, and the
 * reminder cron sends nothing. The API key is never logged,
 * returned, or stored.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  query,
} from "./_generated/server";
import { parseActionPlanData } from "./actionPlan";
import {
  type EmailLanguage,
  emailConfig,
  engagementLink,
  type InviteEmailStatus,
  inviteEmail,
  reminderDay,
  reminderDue,
  reminderEmail,
  shouldSendReminder,
} from "./email";
import { parseSteeringData } from "./steering";

declare const process: { env: Record<string, string | undefined> };

/** Provider status for the UI. Never exposes the key. */
export const status = query({
  args: {},
  returns: v.object({ configured: v.boolean() }),
  handler: async () => ({ configured: emailConfig(process.env).configured }),
});

async function sendViaResend(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<InviteEmailStatus> {
  const config = emailConfig(process.env);
  if (!config.configured || !config.from) return "not_configured";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export const getShareContext = internalQuery({
  args: { shareId: v.id("shares") },
  handler: async (ctx, { shareId }) => {
    const share = await ctx.db.get(shareId);
    if (!share || !share.active || !share.sharedWithEmail) return null;
    const engagement = await ctx.db.get(share.engagementId);
    if (!engagement) return null;
    const owner = await ctx.db.get(share.ownerId);
    const pref = await ctx.db
      .query("userPreferences")
      .withIndex("by_userId_key", q =>
        q.eq("userId", share.ownerId).eq("key", "uiLanguage"),
      )
      .first();
    return {
      ownerId: share.ownerId,
      email: share.sharedWithEmail,
      role: share.role,
      engagementId: share.engagementId,
      company: engagement.company,
      inviterEmail:
        ((owner as Record<string, unknown> | null)?.email as
          | string
          | undefined) ?? null,
      language: (pref?.value === "fr" ? "fr" : "en") as EmailLanguage,
    };
  },
});

export const recordInviteStatus = internalMutation({
  args: {
    shareId: v.id("shares"),
    status: v.union(
      v.literal("sent"),
      v.literal("failed"),
      v.literal("not_configured"),
    ),
  },
  handler: async (ctx, { shareId, status }) => {
    await ctx.db.patch(shareId, {
      inviteEmailStatus: status,
      inviteEmailAt: Date.now(),
    });
  },
});

/**
 * Send (or resend) the invite email for a share. Owner only.
 * Returns the honest delivery status; records it on the share.
 */
export const sendInvite = action({
  args: { shareId: v.id("shares") },
  returns: v.object({
    status: v.union(
      v.literal("sent"),
      v.literal("failed"),
      v.literal("not_configured"),
    ),
  }),
  handler: async (ctx, { shareId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const context = await ctx.runQuery(internal.emailActions.getShareContext, {
      shareId,
    });
    if (!context || context.ownerId !== userId)
      throw new Error("Not authorized");
    const config = emailConfig(process.env);
    const message = inviteEmail({
      language: context.language,
      company: context.company,
      role: context.role,
      inviterEmail: context.inviterEmail,
      link: engagementLink(config.siteUrl, context.engagementId),
    });
    const status = await sendViaResend({ to: context.email, ...message });
    await ctx.runMutation(internal.emailActions.recordInviteStatus, {
      shareId,
      status,
    });
    return { status };
  },
});

// ─── KPI / committee reminders (daily cron) ─────────────────────

export const listReminderCandidates = internalQuery({
  args: {},
  handler: async ctx => {
    const engagements = await ctx.db.query("engagements").collect();
    const candidates = [];
    for (const engagement of engagements) {
      if (engagement.archived) continue;
      if (!engagement.planData && !engagement.committeeData) continue;
      const owner = await ctx.db.get(engagement.userId);
      const ownerEmail = (owner as Record<string, unknown> | null)?.email as
        | string
        | undefined;
      if (!ownerEmail) continue;
      const prefs = await ctx.db
        .query("userPreferences")
        .withIndex("by_userId", q => q.eq("userId", engagement.userId))
        .collect();
      const prefMap = new Map(prefs.map(p => [p.key, p.value]));
      const editors = (
        await ctx.db
          .query("shares")
          .withIndex("by_engagementId", q =>
            q.eq("engagementId", engagement._id),
          )
          .collect()
      )
        .filter(s => s.active && s.role === "editor" && s.sharedWithEmail)
        .map(s => s.sharedWithEmail as string);
      candidates.push({
        engagementId: engagement._id,
        userId: engagement.userId,
        company: engagement.company,
        ownerEmail,
        editorEmails: [...new Set(editors)],
        planData: engagement.planData ?? null,
        committeeData: engagement.committeeData ?? null,
        // Opt-out: Settings > Notifications weekly toggle, default on
        // for reminders (only an explicit "0" disables).
        optedOut: prefMap.get("notif_weekly_summary") === "0",
        language: (prefMap.get("uiLanguage") === "fr"
          ? "fr"
          : "en") as EmailLanguage,
      });
    }
    return candidates;
  },
});

export const claimReminderDay = internalMutation({
  args: { engagementId: v.id("engagements"), userId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, { engagementId, userId }) => {
    const day = reminderDay(Date.now());
    const existing = await ctx.db
      .query("emailReminders")
      .withIndex("by_engagementId_day", q =>
        q.eq("engagementId", engagementId).eq("day", day),
      )
      .first();
    if (existing) return false;
    await ctx.db.insert("emailReminders", {
      engagementId,
      userId,
      day,
      sentAt: Date.now(),
    });
    return true;
  },
});

/**
 * Daily reminder run: due weekly KPI check-ins or an overdue
 * steering committee -> one email to the owner (editors cc'd as
 * separate recipients), max one per engagement per day, opt-out
 * respected. Sends nothing when email is not configured.
 */
export const sendDueReminders = internalAction({
  args: {},
  handler: async ctx => {
    const config = emailConfig(process.env);
    if (!config.configured) return { sent: 0, configured: false };
    const now = Date.now();
    const candidates = await ctx.runQuery(
      internal.emailActions.listReminderCandidates,
      {},
    );
    let sent = 0;
    for (const candidate of candidates) {
      const due = reminderDue({
        planData: parseActionPlanData(candidate.planData),
        committeeData: parseSteeringData(candidate.committeeData),
        now,
      });
      if (
        !shouldSendReminder({
          due: due.due,
          optedOut: candidate.optedOut,
          lastReminderDay: null, // dedupe enforced atomically below
          now,
        })
      )
        continue;
      const claimed = await ctx.runMutation(
        internal.emailActions.claimReminderDay,
        {
          engagementId: candidate.engagementId as Id<"engagements">,
          userId: candidate.userId as Id<"users">,
        },
      );
      if (!claimed) continue;
      const message = reminderEmail({
        language: candidate.language,
        company: candidate.company,
        kpiDueCount: due.kpiDueCount,
        committeeOverdue: due.committeeOverdue,
        link: engagementLink(config.siteUrl, candidate.engagementId),
      });
      const recipients = [
        candidate.ownerEmail,
        ...candidate.editorEmails.filter(e => e !== candidate.ownerEmail),
      ];
      let delivered = false;
      for (const to of recipients) {
        const status = await sendViaResend({ to, ...message });
        if (status === "sent") delivered = true;
      }
      if (delivered) sent += 1;
    }
    return { sent, configured: true };
  },
});
