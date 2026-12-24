/**
 * Email invites + KPI reminders (sprint 22) — pure logic.
 *
 * Honest pluggable email: sending only happens when a provider
 * is configured (RESEND_API_KEY + EMAIL_FROM in Convex env).
 * When unset, status reports not configured and the UI keeps
 * the copy-link flow — nothing is ever faked as sent.
 * Pure (no Convex imports) so it is unit-testable.
 */
import { type ActionPlanData, latestCheckIn } from "./actionPlan";
import type { ProblemLanguage } from "./problem";
import { isCommitteeOverdue, type SteeringData } from "./steering";

export type EmailLanguage = ProblemLanguage;
export type InviteEmailStatus = "sent" | "failed" | "not_configured";

export interface EmailConfig {
  configured: boolean;
  from: string | null;
  siteUrl: string;
}

/** Read provider config from env. Never returns the API key. */
export function emailConfig(
  env: Record<string, string | undefined> = {},
): EmailConfig {
  const from = env.EMAIL_FROM?.trim() || null;
  const siteUrl = (env.SITE_URL?.trim() || "http://localhost:5173").replace(
    /\/$/,
    "",
  );
  return {
    configured: Boolean(env.RESEND_API_KEY?.trim() && from),
    from,
    siteUrl,
  };
}

export function engagementLink(siteUrl: string, engagementId: string): string {
  return `${siteUrl.replace(/\/$/, "")}/engagement/${engagementId}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const ROLE_LABELS: Record<EmailLanguage, Record<string, string>> = {
  fr: { viewer: "lecteur", commenter: "commentateur", editor: "éditeur" },
  en: { viewer: "viewer", commenter: "commenter", editor: "editor" },
};

export interface EmailMessage {
  subject: string;
  text: string;
  html: string;
}

/** Discreet invite email. No engagement content beyond its name. */
export function inviteEmail(input: {
  language: EmailLanguage;
  company: string;
  role: string;
  inviterEmail?: string | null;
  link: string;
}): EmailMessage {
  const role = ROLE_LABELS[input.language][input.role] ?? input.role;
  const company = input.company.trim() || "mckinsead";
  if (input.language === "fr") {
    const from = input.inviterEmail
      ? `${input.inviterEmail} vous invite`
      : "Vous êtes invité(e)";
    const subject = `Invitation mckinsead — ${company}`;
    const text = [
      "Bonjour,",
      "",
      `${from} à rejoindre la mission « ${company} » sur mckinsead, avec le rôle ${role}.`,
      "",
      `Ouvrir la mission : ${input.link}`,
      "",
      "Connectez-vous avec cette adresse e-mail pour activer votre accès.",
      "",
      "— mckinsead",
    ].join("\n");
    return {
      subject,
      text,
      html: htmlBody(text, input.link, "Ouvrir la mission"),
    };
  }
  const from = input.inviterEmail
    ? `${input.inviterEmail} invited you`
    : "You have been invited";
  const subject = `mckinsead invitation — ${company}`;
  const text = [
    "Hello,",
    "",
    `${from} to join the "${company}" engagement on mckinsead, as ${role}.`,
    "",
    `Open the engagement: ${input.link}`,
    "",
    "Sign in with this email address to activate your access.",
    "",
    "— mckinsead",
  ].join("\n");
  return {
    subject,
    text,
    html: htmlBody(text, input.link, "Open the engagement"),
  };
}

function htmlBody(text: string, link: string, cta: string): string {
  const paragraphs = text
    .split("\n\n")
    .map(p => `<p>${escapeHtml(p).replaceAll("\n", "<br>")}</p>`)
    .join("");
  return `<div style="font-family:system-ui,sans-serif;line-height:1.5;color:#1a2b2b">${paragraphs}<p><a href="${escapeHtml(link)}">${escapeHtml(cta)}</a></p></div>`;
}

// ─── Reminders ──────────────────────────────────────────────────

export const CHECK_IN_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export interface ReminderDue {
  kpiDueCount: number;
  committeeOverdue: boolean;
  due: boolean;
}

/** Weekly KPI check-ins due + overdue steering committee. */
export function reminderDue(input: {
  planData: ActionPlanData | null;
  committeeData: SteeringData | null;
  now: number;
}): ReminderDue {
  let kpiDueCount = 0;
  if (input.planData) {
    for (const initiative of input.planData.plan.initiatives) {
      if (initiative.status === "done") continue;
      const last = latestCheckIn(input.planData.checkIns, initiative.id);
      const since = last ? last.at : input.planData.generatedAt;
      if (since && input.now >= since + CHECK_IN_INTERVAL_MS) kpiDueCount += 1;
    }
  }
  const committeeOverdue = isCommitteeOverdue(input.committeeData, input.now);
  return {
    kpiDueCount,
    committeeOverdue,
    due: kpiDueCount > 0 || committeeOverdue,
  };
}

/** UTC day bucket for dedupe: max one reminder per engagement per day. */
export function reminderDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function shouldSendReminder(input: {
  due: boolean;
  optedOut: boolean;
  lastReminderDay: string | null;
  now: number;
}): boolean {
  if (!input.due || input.optedOut) return false;
  return input.lastReminderDay !== reminderDay(input.now);
}

/** Reminder email. Counts only — no KPI values or content. */
export function reminderEmail(input: {
  language: EmailLanguage;
  company: string;
  kpiDueCount: number;
  committeeOverdue: boolean;
  link: string;
}): EmailMessage {
  const company = input.company.trim() || "mckinsead";
  const items: string[] = [];
  if (input.language === "fr") {
    if (input.kpiDueCount > 0)
      items.push(
        `- ${input.kpiDueCount} point(s) KPI hebdomadaire(s) à enregistrer`,
      );
    if (input.committeeOverdue)
      items.push("- Comité de pilotage en retard à tenir");
    const subject = `mckinsead — point hebdomadaire : ${company}`;
    const text = [
      "Bonjour,",
      "",
      `Pour la mission « ${company} » :`,
      ...items,
      "",
      `Ouvrir la mission : ${input.link}`,
      "",
      "Vous pouvez désactiver ces rappels dans Réglages > Notifications.",
      "",
      "— mckinsead",
    ].join("\n");
    return {
      subject,
      text,
      html: htmlBody(text, input.link, "Ouvrir la mission"),
    };
  }
  if (input.kpiDueCount > 0)
    items.push(`- ${input.kpiDueCount} weekly KPI check-in(s) due`);
  if (input.committeeOverdue) items.push("- Steering committee overdue");
  const subject = `mckinsead — weekly check-in: ${company}`;
  const text = [
    "Hello,",
    "",
    `For the "${company}" engagement:`,
    ...items,
    "",
    `Open the engagement: ${input.link}`,
    "",
    "You can turn these reminders off in Settings > Notifications.",
    "",
    "— mckinsead",
  ].join("\n");
  return {
    subject,
    text,
    html: htmlBody(text, input.link, "Open the engagement"),
  };
}
