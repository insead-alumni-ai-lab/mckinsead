import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { getEngagementAccess, requireEngagementAccess } from "./access";
import { recordEvent } from "./analytics";
import { isDecisionTemplateId } from "./decisionTemplates";
import { parseProblemData, parseProblemReformulation } from "./problem";
import {
  SAMPLE_TEMPLATE,
  sampleEngagement,
  sampleFrameworks,
} from "./sampleEngagement";
import { PLAN_DISPLAY_NAMES } from "./subscriptions";

const STAGE_ORDER = [
  "scoping",
  "frameworks",
  "hypothesis",
  "analysis",
  "synthesis",
  "communication",
  "export",
];

const GATE_STAGES = {
  G1: {
    stage: "scoping",
    nextStage: "frameworks",
    invalidates: ["G1", "G3", "G4", "G5"],
  },
  G3: {
    stage: "hypothesis",
    nextStage: "analysis",
    invalidates: ["G3", "G4", "G5"],
  },
  G4: {
    stage: "synthesis",
    nextStage: "communication",
    invalidates: ["G4", "G5"],
  },
  G5: { stage: "communication", nextStage: "export", invalidates: ["G5"] },
} as const;

type GateId = keyof typeof GATE_STAGES;

function parseApprovedGates(value?: string): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((gate): gate is string => typeof gate === "string")
      : [];
  } catch {
    return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateGateData(gate: GateId, raw: string | undefined) {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "");
  } catch {
    throw new Error(`${gate} cannot be approved until its content is saved.`);
  }

  if (gate === "G1") {
    if (
      !isRecord(data) ||
      !["situation", "complication", "question", "answer"].every(key =>
        isNonEmptyString(data[key]),
      )
    ) {
      throw new Error("Complete all four SCQA fields before approving G1.");
    }
    return;
  }

  if (gate === "G3") {
    if (
      !Array.isArray(data) ||
      data.length === 0 ||
      !data.every(
        hypothesis =>
          isRecord(hypothesis) &&
          isNonEmptyString(hypothesis.text) &&
          Array.isArray(hypothesis.children) &&
          hypothesis.children.length > 0 &&
          hypothesis.children.every(
            child => isRecord(child) && isNonEmptyString(child.text),
          ),
      )
    ) {
      throw new Error(
        "Add a non-empty hypothesis tree with at least one sub-hypothesis per branch before approving G3.",
      );
    }
    return;
  }

  if (gate === "G4") {
    if (
      !isRecord(data) ||
      !isNonEmptyString(data.governingThought) ||
      !Array.isArray(data.keyLines) ||
      data.keyLines.length !== 3 ||
      !data.keyLines.every(isNonEmptyString)
    ) {
      throw new Error(
        "Complete the governing thought and all three key lines before approving G4.",
      );
    }
    return;
  }

  if (
    !isRecord(data) ||
    !Array.isArray(data.slides) ||
    data.slides.length < 3 ||
    !data.slides.every(
      slide =>
        isRecord(slide) &&
        isNonEmptyString(slide.title) &&
        isNonEmptyString(slide.body),
    )
  ) {
    throw new Error(
      "Create at least three slides with a title and body before approving G5.",
    );
  }
}

// ─── Queries ──────────────────────────────────────────────────

/** List all engagements for the current user (newest first). */
export const list = query({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const engs = await ctx.db
      .query("engagements")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .order("desc")
      .collect();
    return engs;
  },
});

/** Get a single engagement by ID (owner OR shared user). */
export const get = query({
  args: { id: v.id("engagements") },
  handler: async (ctx, { id }) => {
    const access = await getEngagementAccess(ctx, id);
    return access?.engagement ?? null;
  },
});

// ─── Mutations ────────────────────────────────────────────────

/** Create a new engagement. Enforces session limits. Wires gamification & audit. */
export const create = mutation({
  args: {
    company: v.string(),
    industry: v.string(),
    question: v.optional(v.string()),
    geographies: v.optional(v.string()),
    competitors: v.optional(v.string()),
    template: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // ── Check subscription & session limit ──
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .unique();

    if (!sub) {
      return {
        success: false,
        reason: "No subscription. Please complete onboarding.",
      };
    }
    if (sub.status !== "active" && sub.status !== "trialing") {
      return { success: false, reason: "Subscription not active." };
    }

    // Monthly reset for paid plans. The free trial is 3 engagements in
    // total (no monthly reset), enough to finish one full journey.
    const now = Date.now();
    if (
      sub.plan !== "free" &&
      sub.currentPeriodEnd &&
      now > sub.currentPeriodEnd
    ) {
      await ctx.db.patch(sub._id, {
        sessionsUsed: 0,
        currentPeriodStart: now,
        currentPeriodEnd: now + 30 * 24 * 60 * 60 * 1000,
      });
      sub.sessionsUsed = 0;
    }

    if (!sub.currentPeriodStart) {
      await ctx.db.patch(sub._id, {
        currentPeriodStart: now,
        currentPeriodEnd: now + 30 * 24 * 60 * 60 * 1000,
      });
    }

    if (sub.sessionsUsed >= sub.sessionsLimit) {
      const plan = sub.plan;
      const limit = sub.sessionsLimit;
      return {
        success: false,
        reason:
          plan === "free"
            ? `You've used all ${limit} free-trial engagements. Upgrade to Founder (€49/month) for effectively unlimited engagements.`
            : `You've used all ${limit} engagements for this month on the ${PLAN_DISPLAY_NAMES[plan]} plan.`,
        limitReached: true,
        currentPlan: plan,
        sessionsUsed: sub.sessionsUsed,
        sessionsLimit: limit,
      };
    }

    // ── Create the engagement ──
    const engId = await ctx.db.insert("engagements", {
      userId,
      company: args.company,
      industry: args.industry,
      question: args.question,
      geographies: args.geographies,
      competitors: args.competitors,
      stage: "scoping",
      progress: 0,
      // Sprint 21: only known decision templates are stored.
      template: isDecisionTemplateId(args.template) ? args.template : undefined,
    });

    // ── Increment session counter ──
    await ctx.db.patch(sub._id, { sessionsUsed: sub.sessionsUsed + 1 });

    // ── Gamification (#1): Award XP and badge ──
    await ctx.scheduler.runAfter(0, internal.gamification.internalAwardXP, {
      userId,
      amount: 10,
      reason: "Created engagement",
    });
    await ctx.scheduler.runAfter(0, internal.gamification.internalAwardBadge, {
      userId,
      badgeId: "first_engagement",
    });

    // Check for multi_engagement badge
    const allEngs = await ctx.db
      .query("engagements")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();
    if (allEngs.length >= 5) {
      await ctx.scheduler.runAfter(
        0,
        internal.gamification.internalAwardBadge,
        {
          userId,
          badgeId: "multi_engagement",
        },
      );
    }

    // ── Audit trail (#2) ──
    await ctx.scheduler.runAfter(0, internal.audit.logAction, {
      userId,
      engagementId: engId,
      action: "engagement.created",
      details: JSON.stringify({
        company: args.company,
        industry: args.industry,
      }),
    });

    await recordEvent(ctx, {
      userId,
      event: "engagement_created",
      engagementId: engId,
      props: {
        source: "manual",
        hasTemplate: isDecisionTemplateId(args.template),
      },
    });

    return {
      success: true,
      engagementId: engId,
      remaining: sub.sessionsLimit - sub.sessionsUsed - 1,
    };
  },
});

/** Update engagement stage / progress. */
export const updateStage = mutation({
  args: {
    id: v.id("engagements"),
    stage: v.optional(v.string()),
    progress: v.optional(v.number()),
  },
  handler: async (ctx, { id, stage, progress }) => {
    const access = await requireEngagementAccess(ctx, id, ["owner", "editor"]);
    const userId = access.userId;
    const eng = access.engagement;
    if (stage !== undefined) {
      const targetIndex = STAGE_ORDER.indexOf(stage);
      if (targetIndex === -1) throw new Error("Invalid engagement stage");
      const approved = new Set(parseApprovedGates(eng.gatesApproved));
      const requiredGates = [
        ...(targetIndex >= 1 ? ["G1"] : []),
        ...(targetIndex >= 3 ? ["G3"] : []),
        ...(targetIndex >= 5 ? ["G4"] : []),
        ...(targetIndex >= 6 ? ["G5"] : []),
      ];
      const missingGate = requiredGates.find(gate => !approved.has(gate));
      if (missingGate) {
        throw new Error(
          `Approve ${missingGate} before proceeding to ${stage}.`,
        );
      }
    }
    const patch: Record<string, unknown> = {};
    if (stage !== undefined) patch.stage = stage;
    if (progress !== undefined) patch.progress = progress;
    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(id, patch);
    }

    // ── Audit trail (#2) ──
    if (stage !== undefined) {
      await ctx.scheduler.runAfter(0, internal.audit.logAction, {
        userId,
        engagementId: id,
        action: "engagement.stageChanged",
        details: JSON.stringify({ stage, progress }),
      });
    }
  },
});

/** Approve or revoke a workflow gate after validating its persisted stage data. */
export const setGateApproval = mutation({
  args: {
    id: v.id("engagements"),
    gate: v.union(
      v.literal("G1"),
      v.literal("G3"),
      v.literal("G4"),
      v.literal("G5"),
    ),
    approved: v.boolean(),
    stageData: v.optional(v.string()),
  },
  handler: async (ctx, { id, gate, approved, stageData }) => {
    const access = await requireEngagementAccess(ctx, id, ["owner", "editor"]);
    const userId = access.userId;
    const eng = access.engagement;

    if (approved && eng.stage !== GATE_STAGES[gate].stage) {
      throw new Error(
        `Open the ${GATE_STAGES[gate].stage} stage to approve ${gate}.`,
      );
    }

    const dataField = {
      G1: "scopingData",
      G3: "hypothesisData",
      G4: "synthesisData",
      G5: "communicationData",
    } as const;
    const data = stageData ?? eng[dataField[gate]];
    if (approved) validateGateData(gate, data);

    const gates = new Set(parseApprovedGates(eng.gatesApproved));
    if (approved) {
      const prerequisites: Partial<Record<GateId, GateId[]>> = {
        G3: ["G1"],
        G4: ["G1", "G3"],
        G5: ["G1", "G3", "G4"],
      };
      const missingGate = prerequisites[gate]?.find(
        prerequisite => !gates.has(prerequisite),
      );
      if (missingGate) {
        throw new Error(`Approve ${missingGate} before approving ${gate}.`);
      }
      gates.add(gate);
    } else {
      for (const invalidatedGate of GATE_STAGES[gate].invalidates) {
        gates.delete(invalidatedGate);
      }
    }

    const patch: Record<string, unknown> = {
      gatesApproved: JSON.stringify([...gates]),
    };
    if (stageData !== undefined) patch[dataField[gate]] = stageData;

    const targetStage = GATE_STAGES[gate].stage;
    const nextStage = GATE_STAGES[gate].nextStage;
    if (approved) {
      patch.stage = nextStage;
      const nextProgress = Math.round(
        ((STAGE_ORDER.indexOf(nextStage) + 1) / STAGE_ORDER.length) * 100,
      );
      patch.progress = Math.max(eng.progress, nextProgress);
    } else if (
      STAGE_ORDER.indexOf(eng.stage) > STAGE_ORDER.indexOf(targetStage)
    ) {
      patch.stage = targetStage;
    }

    await ctx.db.patch(id, patch);
    if (approved) {
      await recordEvent(ctx, {
        userId,
        event: "gate_confirmed",
        engagementId: id,
        props: { gate },
      });
    }
    await ctx.scheduler.runAfter(0, internal.audit.logAction, {
      userId,
      engagementId: id,
      action: approved ? "engagement.gateApproved" : "engagement.gateRevoked",
      details: JSON.stringify({ gate }),
    });
  },
});

/** Save stage-specific data (SCQA, hypothesis tree, synthesis, etc.). */
export const saveStageData = mutation({
  args: {
    id: v.id("engagements"),
    scopingData: v.optional(v.string()),
    hypothesisData: v.optional(v.string()),
    analysisData: v.optional(v.string()),
    analysisInputs: v.optional(v.string()),
    synthesisData: v.optional(v.string()),
    communicationData: v.optional(v.string()),
    problemData: v.optional(v.string()),
    interviewData: v.optional(v.string()),
    memoData: v.optional(v.string()),
    reviewData: v.optional(v.string()),
    planData: v.optional(v.string()),
    committeeData: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...data }) => {
    const access = await requireEngagementAccess(ctx, id, ["owner", "editor"]);
    const eng = access.engagement;

    const patch: Record<string, string> = {};
    if (data.scopingData !== undefined) patch.scopingData = data.scopingData;
    if (data.hypothesisData !== undefined)
      patch.hypothesisData = data.hypothesisData;
    if (data.analysisData !== undefined) patch.analysisData = data.analysisData;
    if (data.analysisInputs !== undefined)
      patch.analysisInputs = data.analysisInputs;
    if (data.synthesisData !== undefined)
      patch.synthesisData = data.synthesisData;
    if (data.communicationData !== undefined)
      patch.communicationData = data.communicationData;
    if (data.problemData !== undefined) patch.problemData = data.problemData;
    if (data.interviewData !== undefined)
      patch.interviewData = data.interviewData;
    // Memo edits never invalidate gates: it is an output document.
    if (data.memoData !== undefined) patch.memoData = data.memoData;
    // Review edits never invalidate gates; staleness vs upstream
    // work is flagged via the fingerprint stored in reviewData.
    if (data.reviewData !== undefined) patch.reviewData = data.reviewData;
    // Plan edits/check-ins never invalidate gates; staleness vs the
    // recommendation is flagged via the fingerprint in planData.
    if (data.planData !== undefined) patch.planData = data.planData;
    // Committee edits/decisions/history never invalidate gates.
    if (data.committeeData !== undefined)
      patch.committeeData = data.committeeData;

    const invalidated = new Set<string>();
    if (
      (data.scopingData !== undefined &&
        data.scopingData !== eng.scopingData) ||
      (data.problemData !== undefined && data.problemData !== eng.problemData)
    ) {
      for (const gate of GATE_STAGES.G1.invalidates) invalidated.add(gate);
    }
    if (
      data.hypothesisData !== undefined &&
      data.hypothesisData !== eng.hypothesisData
    ) {
      for (const gate of GATE_STAGES.G3.invalidates) invalidated.add(gate);
    }
    if (
      (data.analysisData !== undefined &&
        data.analysisData !== eng.analysisData) ||
      (data.analysisInputs !== undefined &&
        data.analysisInputs !== eng.analysisInputs) ||
      (data.synthesisData !== undefined &&
        data.synthesisData !== eng.synthesisData)
    ) {
      for (const gate of GATE_STAGES.G4.invalidates) invalidated.add(gate);
    }
    if (
      data.communicationData !== undefined &&
      data.communicationData !== eng.communicationData
    ) {
      for (const gate of GATE_STAGES.G5.invalidates) invalidated.add(gate);
    }
    const approvedGates = parseApprovedGates(eng.gatesApproved);
    const remainingGates = approvedGates.filter(gate => !invalidated.has(gate));
    if (remainingGates.length !== approvedGates.length) {
      patch.gatesApproved = JSON.stringify(remainingGates);
      const earliestInvalidatedGate = (["G1", "G3", "G4", "G5"] as const).find(
        gate => approvedGates.includes(gate) && invalidated.has(gate),
      );
      if (
        earliestInvalidatedGate &&
        STAGE_ORDER.indexOf(eng.stage) >
          STAGE_ORDER.indexOf(GATE_STAGES[earliestInvalidatedGate].stage)
      ) {
        patch.stage = GATE_STAGES[earliestInvalidatedGate].stage;
      }
    }

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(id, patch);
    }
  },
});

/**
 * Confirm the clear-problem reformulation (sprint 10). Validates the
 * Situation / Complications / Key Questions structure server-side,
 * marks it confirmed, and sets the engagement question to the clear
 * problem so every downstream prompt works from the confirmed framing.
 */
export const confirmProblem = mutation({
  args: {
    id: v.id("engagements"),
    rawInput: v.string(),
    reformulation: v.string(), // JSON ProblemReformulation
  },
  handler: async (ctx, { id, rawInput, reformulation }) => {
    const access = await requireEngagementAccess(ctx, id, ["owner", "editor"]);
    const parsed = parseProblemReformulation(JSON.parse(reformulation));
    const problemData = JSON.stringify({
      rawInput: rawInput.slice(0, 8000),
      reformulation: parsed,
      confirmed: true,
      confirmedAt: Date.now(),
    });
    const previous = parseProblemData(access.engagement.problemData);
    const changed =
      !previous?.confirmed ||
      JSON.stringify(previous.reformulation) !== JSON.stringify(parsed);
    const patch: Record<string, unknown> = {
      problemData,
      question: parsed.clearProblem,
    };
    if (changed) {
      // A new framing invalidates downstream gates, like scoping edits.
      const approved = parseApprovedGates(access.engagement.gatesApproved);
      if (approved.length > 0) {
        patch.gatesApproved = JSON.stringify([]);
        patch.stage = "scoping";
      }
    }
    await ctx.db.patch(id, patch);
    await ctx.scheduler.runAfter(0, internal.audit.logAction, {
      userId: access.userId,
      engagementId: id,
      action: "problem.confirmed",
      details: JSON.stringify({ language: parsed.language }),
    });
    return { success: true, clearProblem: parsed.clearProblem };
  },
});

/** Clone an engagement to your own account (anyone with access). */
export const clone = mutation({
  args: { id: v.id("engagements") },
  handler: async (ctx, { id }) => {
    const access = await requireEngagementAccess(ctx, id, [
      "owner",
      "editor",
      "commenter",
      "viewer",
    ]);
    const userId = access.userId;
    const eng = access.engagement;

    // Check session limit
    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .unique();
    if (!sub || (sub.status !== "active" && sub.status !== "trialing"))
      throw new Error("No active subscription");
    if (sub.sessionsUsed >= sub.sessionsLimit) {
      return {
        success: false,
        reason:
          "Engagement limit reached. Upgrade to Founder (€49/month) to clone more engagements.",
      };
    }

    // Create the clone
    const cloneId = await ctx.db.insert("engagements", {
      userId,
      company: `${eng.company} (copy)`,
      industry: eng.industry,
      question: eng.question,
      geographies: eng.geographies,
      competitors: eng.competitors,
      stage: eng.stage,
      progress: eng.progress,
      template: eng.template,
      scopingData: eng.scopingData,
      hypothesisData: eng.hypothesisData,
      analysisData: eng.analysisData,
      analysisInputs: eng.analysisInputs,
      synthesisData: eng.synthesisData,
      communicationData: eng.communicationData,
      gatesApproved: eng.gatesApproved,
      problemData: eng.problemData,
      interviewData: eng.interviewData,
      memoData: eng.memoData,
      reviewData: eng.reviewData,
      planData: eng.planData,
      committeeData: eng.committeeData,
    });

    // Clone framework data
    const frameworks = await ctx.db
      .query("frameworkData")
      .withIndex("by_engagementId", q => q.eq("engagementId", id))
      .collect();
    for (const fw of frameworks) {
      await ctx.db.insert("frameworkData", {
        engagementId: cloneId,
        framework: fw.framework,
        data: fw.data,
        status: fw.status,
        error: fw.error,
        generatedAt: fw.generatedAt,
      });
    }

    // Increment session counter
    await ctx.db.patch(sub._id, { sessionsUsed: sub.sessionsUsed + 1 });

    // ── Gamification (#1) ──
    await ctx.scheduler.runAfter(0, internal.gamification.internalAwardXP, {
      userId,
      amount: 5,
      reason: "Cloned engagement",
    });

    // ── Audit trail (#2) ──
    await ctx.scheduler.runAfter(0, internal.audit.logAction, {
      userId,
      engagementId: cloneId,
      action: "engagement.cloned",
      details: JSON.stringify({ sourceId: id, company: eng.company }),
    });

    await recordEvent(ctx, {
      userId,
      event: "engagement_created",
      engagementId: cloneId,
      props: { source: "clone", hasTemplate: !!eng.template },
    });
    return { success: true, engagementId: cloneId };
  },
});

/** Toggle archived status on an engagement. */
export const toggleArchive = mutation({
  args: { id: v.id("engagements") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const eng = await ctx.db.get(id);
    if (!eng || eng.userId !== userId) throw new Error("Not found");
    const newArchived = !eng.archived;
    await ctx.db.patch(id, { archived: newArchived });
    return { archived: newArchived };
  },
});

/** Delete an engagement. */
export const remove = mutation({
  args: { id: v.id("engagements") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const eng = await ctx.db.get(id);
    if (!eng || eng.userId !== userId) throw new Error("Not found");

    // ── Audit trail (#2) ──
    await ctx.scheduler.runAfter(0, internal.audit.logAction, {
      userId,
      action: "engagement.deleted",
      details: JSON.stringify({ company: eng.company, industry: eng.industry }),
    });

    // Remove attached data with the engagement (sources sprint 4;
    // shares/framework/chat/versions sprint 7 — no orphaned access).
    for (const table of [
      "engagementSources",
      "shares",
      "frameworkData",
      "chatMessages",
      "engagementVersions",
    ] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_engagementId", q => q.eq("engagementId", id))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
    }

    await ctx.db.delete(id);
  },
});

/**
 * Create (or return the existing) pre-written sample engagement so a
 * new user can see a completed journey immediately. Does not consume
 * a trial engagement and spends no AI credits.
 */
export const createSample = mutation({
  args: {},
  handler: async ctx => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const existing = await ctx.db
      .query("engagements")
      .withIndex("by_userId", q => q.eq("userId", userId))
      .collect();
    const sample = existing.find(e => e.template === SAMPLE_TEMPLATE);
    if (sample) {
      await recordEvent(ctx, {
        userId,
        event: "sample_viewed",
        engagementId: sample._id,
        props: { created: false },
      });
      return { success: true, engagementId: sample._id, created: false };
    }

    const engagementId = await ctx.db.insert("engagements", {
      userId,
      ...sampleEngagement,
    });
    for (const fw of sampleFrameworks) {
      await ctx.db.insert("frameworkData", {
        engagementId,
        framework: fw.framework,
        data: JSON.stringify(fw.data),
        status: "done",
        generatedAt: Date.now(),
      });
    }
    await recordEvent(ctx, {
      userId,
      event: "sample_viewed",
      engagementId,
      props: { created: true },
    });
    return { success: true, engagementId, created: true };
  },
});
