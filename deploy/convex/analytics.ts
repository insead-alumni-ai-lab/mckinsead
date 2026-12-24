/**
 * Product analytics (sprint 8) — privacy-respecting funnel measurement.
 *
 * Events live in Convex only: no third-party trackers, no cookies, no
 * engagement content, no PII beyond the userId that already identifies
 * the account. Event names and props are allowlisted server-side, so a
 * client cannot invent events or smuggle content into props.
 *
 * Most events are recorded server-side where the action happens
 * (engagement creation, gate approval, research, checkout, webhook).
 * The public `track` mutation exists for client-only moments (deck
 * export happens in the browser) and is auth-required.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  type MutationCtx,
  mutation,
} from "./_generated/server";
import { getEngagementAccess } from "./access";

export const ANALYTICS_EVENTS = [
  "signup_completed",
  "onboarding_completed",
  "engagement_created",
  "sample_viewed",
  "autopilot_started",
  "gate_confirmed",
  "research_run",
  "deck_exported",
  "checkout_started",
  "subscription_activated",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsProps = Record<string, string | number | boolean>;

// Per-event prop allowlist: key -> allowed values (enum) or kind.
// Anything not listed here is dropped, never stored.
const PROP_RULES: Record<
  AnalyticsEvent,
  Record<string, readonly string[] | "number" | "boolean">
> = {
  signup_completed: { provider: ["password", "google", "unknown"] },
  onboarding_completed: { mode: ["cloud", "byok", "paid"] },
  engagement_created: {
    source: ["manual", "autopilot", "clone"],
    hasTemplate: "boolean",
  },
  sample_viewed: { created: "boolean" },
  autopilot_started: { source: ["dashboard", "engagement"] },
  gate_confirmed: { gate: ["G1", "G3", "G4", "G5"] },
  research_run: { added: "number", success: "boolean" },
  deck_exported: {
    format: [
      "pptx",
      "pdf",
      "html",
      "json",
      "marp",
      "slides-html",
      "slides-pdf",
    ],
  },
  checkout_started: { plan: ["starter", "premium"] },
  subscription_activated: { plan: ["starter", "premium"] },
};

export function isAnalyticsEvent(name: unknown): name is AnalyticsEvent {
  return (
    typeof name === "string" &&
    (ANALYTICS_EVENTS as readonly string[]).includes(name)
  );
}

/**
 * Validate an event name and sanitise its props against the allowlist.
 * Throws on an unknown event; unknown/invalid props are dropped.
 */
export function validateAnalyticsEvent(
  name: unknown,
  props?: Record<string, unknown> | null,
): { event: AnalyticsEvent; props: AnalyticsProps } {
  if (!isAnalyticsEvent(name)) {
    throw new Error(`Unknown analytics event: ${String(name)}`);
  }
  const rules = PROP_RULES[name];
  const clean: AnalyticsProps = {};
  if (props && typeof props === "object") {
    for (const [key, rule] of Object.entries(rules)) {
      const value = props[key];
      if (value === undefined) continue;
      if (rule === "number") {
        if (typeof value === "number" && Number.isFinite(value)) {
          clean[key] = Math.max(0, Math.min(10_000, Math.round(value)));
        }
      } else if (rule === "boolean") {
        if (typeof value === "boolean") clean[key] = value;
      } else if (typeof value === "string" && rule.includes(value)) {
        clean[key] = value;
      }
    }
  }
  return { event: name, props: clean };
}

// ─── Funnel aggregation (pure, unit-tested) ─────────────────────

export interface AnalyticsEventRow {
  userId: string;
  event: string;
  timestamp: number;
  props?: string;
}

export const FUNNEL_STEPS = [
  { key: "signup_completed", label: "Signed up" },
  { key: "onboarding_completed", label: "Onboarding completed" },
  { key: "engagement_created", label: "First engagement created" },
  { key: "autopilot_started", label: "Autopilot started" },
  { key: "deck_exported", label: "Deck exported" },
  { key: "subscription_activated", label: "Paid (Founder)" },
] as const;

/**
 * Funnel over a trailing window: unique users per step, conversion
 * from the previous step and from the top. This is an activity
 * funnel (events inside the window), not a signup cohort — a user
 * who signed up earlier and exports today counts at export only.
 */
export function computeFunnel(
  rows: AnalyticsEventRow[],
  now: number,
  days: number,
) {
  const since = now - days * 24 * 60 * 60 * 1000;
  const inWindow = rows.filter(r => r.timestamp >= since && r.timestamp <= now);

  const usersByEvent = new Map<string, Set<string>>();
  const countByEvent = new Map<string, number>();
  for (const row of inWindow) {
    if (!isAnalyticsEvent(row.event)) continue;
    countByEvent.set(row.event, (countByEvent.get(row.event) ?? 0) + 1);
    let users = usersByEvent.get(row.event);
    if (!users) {
      users = new Set();
      usersByEvent.set(row.event, users);
    }
    users.add(row.userId);
  }

  const steps = FUNNEL_STEPS.map((step, i) => {
    const users = usersByEvent.get(step.key)?.size ?? 0;
    const prevUsers =
      i === 0 ? users : (usersByEvent.get(FUNNEL_STEPS[i - 1].key)?.size ?? 0);
    const topUsers = usersByEvent.get(FUNNEL_STEPS[0].key)?.size ?? 0;
    return {
      key: step.key,
      label: step.label,
      users,
      events: countByEvent.get(step.key) ?? 0,
      conversionFromPrevious:
        i === 0 ? 100 : prevUsers > 0 ? round1((users / prevUsers) * 100) : 0,
      conversionFromTop:
        i === 0 ? 100 : topUsers > 0 ? round1((users / topUsers) * 100) : 0,
    };
  });

  // Breakdowns that help diagnose drop-off without any content.
  const gates: Record<string, number> = {};
  const exportFormats: Record<string, number> = {};
  for (const row of inWindow) {
    if (row.event !== "gate_confirmed" && row.event !== "deck_exported") {
      continue;
    }
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(row.props ?? "{}");
    } catch {
      continue;
    }
    if (row.event === "gate_confirmed" && typeof parsed.gate === "string") {
      gates[parsed.gate] = (gates[parsed.gate] ?? 0) + 1;
    }
    if (row.event === "deck_exported" && typeof parsed.format === "string") {
      exportFormats[parsed.format] = (exportFormats[parsed.format] ?? 0) + 1;
    }
  }

  return {
    days,
    since,
    totalEvents: inWindow.length,
    steps,
    eventCounts: Object.fromEntries(
      ANALYTICS_EVENTS.map(e => [e, countByEvent.get(e) ?? 0]),
    ),
    gates,
    exportFormats,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ─── Recording ──────────────────────────────────────────────────

/** Server-side recording from mutations. Never throws into the caller
 *  path for a bad event name in our own code — validation errors here
 *  are programming errors and should surface in tests, not users. */
export async function recordEvent(
  ctx: MutationCtx,
  args: {
    userId: Id<"users">;
    event: AnalyticsEvent;
    engagementId?: Id<"engagements">;
    props?: AnalyticsProps;
  },
): Promise<void> {
  const { event, props } = validateAnalyticsEvent(args.event, args.props);
  await ctx.db.insert("analyticsEvents", {
    userId: args.userId,
    event,
    engagementId: args.engagementId,
    props: Object.keys(props).length > 0 ? JSON.stringify(props) : undefined,
    timestamp: Date.now(),
  });
}

const propsValidator = v.optional(
  v.record(v.string(), v.union(v.string(), v.number(), v.boolean())),
);

/** Internal recording for actions/webhooks (no auth context). */
export const record = internalMutation({
  args: {
    userId: v.id("users"),
    event: v.string(),
    engagementId: v.optional(v.id("engagements")),
    props: propsValidator,
  },
  handler: async (ctx, args) => {
    const { event, props } = validateAnalyticsEvent(args.event, args.props);
    await ctx.db.insert("analyticsEvents", {
      userId: args.userId,
      event,
      engagementId: args.engagementId,
      props: Object.keys(props).length > 0 ? JSON.stringify(props) : undefined,
      timestamp: Date.now(),
    });
  },
});

/**
 * Client tracking for browser-only moments (deck export). Auth is
 * required, the event/props are allowlisted, and an engagementId is
 * only stored if the caller actually has access to that engagement.
 */
export const track = mutation({
  args: {
    event: v.string(),
    engagementId: v.optional(v.id("engagements")),
    props: propsValidator,
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const { event, props } = validateAnalyticsEvent(args.event, args.props);
    let engagementId = args.engagementId;
    if (engagementId) {
      const access = await getEngagementAccess(ctx, engagementId);
      if (!access) engagementId = undefined;
    }
    await ctx.db.insert("analyticsEvents", {
      userId,
      event,
      engagementId,
      props: Object.keys(props).length > 0 ? JSON.stringify(props) : undefined,
      timestamp: Date.now(),
    });
    return { ok: true };
  },
});
