/**
 * Autopilot (sprint 3) — server side of the one-click guided run.
 *
 * The orchestration itself lives in the client
 * (src/components/engagement/AutopilotPanel.tsx) so it can pause at
 * decision gates and resume from persisted engagement state. This
 * module provides:
 *  - setState: persist autopilot run state on the engagement so
 *    leaving and returning shows where the run stopped.
 *  - generateAnalysis / generateSynthesis / generateSlides: the
 *    stage-generation actions previously inlined as prompts in
 *    StagePanels.tsx, moved server-side so manual panels and
 *    autopilot share exactly one implementation.
 *
 * All actions are auth-gated and owner/editor-only (sprint 7:
 * shared editors can drive generation; viewers/commenters cannot), and they
 * resolve AI config for the engagement owner exactly like
 * frameworkAi does. Plan limits are enforced at engagement creation;
 * autopilot creates no engagements and cannot bypass them.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action, mutation } from "./_generated/server";
import { requireEngagementAccess } from "./access";
import { recordEvent } from "./analytics";
import {
  buildEvidenceContext,
  type EvidenceSource,
  evidenceRules,
} from "./evidence";
import { callLLMChat, resolveAiConfig, sanitizeForLLM } from "./llm";
import { formatProblemForPrompt, parseProblemData } from "./problem";

// ─── Persisted run state ──────────────────────────────────────

export const setState = mutation({
  args: {
    engagementId: v.id("engagements"),
    enabled: v.boolean(),
    problem: v.optional(v.string()),
    status: v.union(
      v.literal("running"),
      v.literal("paused"),
      v.literal("error"),
      v.literal("complete"),
    ),
    step: v.string(),
    error: v.optional(v.string()),
    // Sprint 9: autopilot web-research opt-in. Optional so older
    // clients/state keep working; undefined preserves previous value.
    researchFirst: v.optional(v.boolean()),
    researchDone: v.optional(v.boolean()),
    researchNotice: v.optional(v.string()),
    // Sprint 14: partner-review checkpoint acknowledged (continue
    // anyway allowed). Undefined preserves previous value.
    partnerReviewAck: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const access = await requireEngagementAccess(ctx, args.engagementId, [
      "owner",
      "editor",
    ]);
    // Record the start of a run, not every state update: only the
    // transition into an enabled, running autopilot counts.
    let wasRunning = false;
    let prev: Record<string, unknown> = {};
    try {
      prev = JSON.parse(access.engagement.autopilotData ?? "{}");
      wasRunning = prev.enabled === true && prev.status === "running";
    } catch {
      wasRunning = false;
      prev = {};
    }
    await ctx.db.patch(args.engagementId, {
      autopilotData: JSON.stringify({
        enabled: args.enabled,
        problem: args.problem,
        status: args.status,
        step: args.step,
        error: args.error,
        researchFirst: args.researchFirst ?? prev.researchFirst,
        researchDone: args.researchDone ?? prev.researchDone,
        researchNotice: args.researchNotice ?? prev.researchNotice,
        partnerReviewAck: args.partnerReviewAck ?? prev.partnerReviewAck,
        updatedAt: Date.now(),
      }),
    });
    if (args.enabled && args.status === "running" && !wasRunning) {
      await recordEvent(ctx, {
        userId: access.userId,
        event: "autopilot_started",
        engagementId: args.engagementId,
        props: { source: "engagement" },
      });
    }
  },
});

// ─── Shared helpers ───────────────────────────────────────────

interface EngagementDoc {
  _id: Id<"engagements">;
  userId: Id<"users">;
  company: string;
  industry: string;
  question?: string;
  hypothesisData?: string;
  analysisData?: string;
  analysisInputs?: string;
  synthesisData?: string;
  problemData?: string;
}

async function loadEditableEngagement(
  ctx: ActionCtx,
  engagementId: Id<"engagements">,
): Promise<{ engagement: EngagementDoc } | { error: string }> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return { error: "Not authenticated" };
  const engagement = (await ctx.runQuery(api.engagements.get, {
    id: engagementId,
  })) as EngagementDoc | null;
  if (!engagement) return { error: "Engagement not found" };
  const role = await ctx.runQuery(api.collaboration.myRole, {
    engagementId,
  });
  if (role !== "owner" && role !== "editor") {
    return {
      error:
        "Only the owner or an editor can run generation. Ask the owner to upgrade your role.",
    };
  }
  return { engagement };
}

async function completedFrameworks(
  ctx: ActionCtx,
  engagementId: Id<"engagements">,
): Promise<string> {
  const frameworkData = await ctx.runQuery(api.frameworkData.listByEngagement, {
    engagementId,
  });
  return frameworkData
    .filter(
      (item: { status: string; data: string }) =>
        item.status === "done" && item.data !== "{}",
    )
    .map(
      (item: { framework: string; data: string }) =>
        `${item.framework}: ${sanitizeForLLM(item.data)}`,
    )
    .join("\n");
}

/** Attached sources as a labelled evidence block (sprint 4). */
async function evidenceContext(
  ctx: ActionCtx,
  engagementId: Id<"engagements">,
): Promise<string> {
  const sources: EvidenceSource[] = await ctx.runQuery(
    internal.sources.listForPrompt,
    { engagementId },
  );
  return buildEvidenceContext(
    sources.map(s => ({
      name: sanitizeForLLM(s.name),
      text: sanitizeForLLM(s.text),
    })),
  );
}

async function strategyPrompt(
  ctx: ActionCtx,
  engagement: EngagementDoc,
  framework: string,
  context: string,
  prompt: string,
): Promise<string> {
  const systemPrompt = [
    "You are a senior strategy consultant trained in McKinsey-style problem solving.",
    "Apply structured frameworks (MECE, hypothesis-driven, so-what discipline).",
    "Be specific, actionable, and grounded in evidence.",
    `Focus on the ${framework} framework.`,
    `Context: ${context}`,
  ].join(" ");
  const aiConfig = await resolveAiConfig(ctx, engagement.userId);
  return callLLMChat(aiConfig, systemPrompt, [
    { role: "user", content: prompt },
  ]);
}

function parseJson(text: string): unknown {
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(clean);
}

function formatHypotheses(hypothesisData?: string): string {
  if (!hypothesisData) return "No saved hypothesis tree.";
  try {
    const parsed: unknown = JSON.parse(hypothesisData);
    if (!Array.isArray(parsed)) return "No saved hypothesis tree.";
    const lines: string[] = [];
    parsed.forEach((node, index) => {
      if (typeof node !== "object" || node === null) return;
      const root = node as Record<string, unknown>;
      const id = typeof root.id === "string" ? root.id : `H${index + 1}`;
      const status =
        typeof root.status === "string" ? root.status.toUpperCase() : "OPEN";
      lines.push(`- ${id} [${status}]: ${String(root.text ?? "")}`);
      if (typeof root.evidence === "string" && root.evidence) {
        lines.push(`  Evidence: ${root.evidence}`);
      }
      const children = Array.isArray(root.children) ? root.children : [];
      children.forEach((child, childIndex) => {
        if (typeof child !== "object" || child === null) return;
        const sub = child as Record<string, unknown>;
        const childId =
          typeof sub.id === "string" ? sub.id : `${id}.${childIndex + 1}`;
        const childStatus =
          typeof sub.status === "string" ? sub.status.toUpperCase() : "OPEN";
        lines.push(
          `  - ${childId} [${childStatus}]: ${String(sub.text ?? "")}`,
        );
        if (typeof sub.evidence === "string" && sub.evidence) {
          lines.push(`    Evidence: ${sub.evidence}`);
        }
      });
    });
    return lines.length > 0 ? lines.join("\n") : "No saved hypothesis tree.";
  } catch {
    return "Saved hypothesis tree could not be read.";
  }
}

function extractDataGaps(analysisData?: string): string[] {
  if (!analysisData) return [];
  return analysisData
    .split("\n")
    .map(line => line.trim())
    .filter(line => line.includes("Data Gap:"))
    .map(line =>
      line
        .replace(/^[-*]\s*/, "")
        .replace(/🟡\s*/g, "")
        .replace(/\*\*/g, "")
        .replace(/^Data Gap:\s*/i, "")
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 8);
}

// ─── Analysis ─────────────────────────────────────────────────

export const generateAnalysis = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    dataGaps: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId }) => {
    const loaded = await loadEditableEngagement(ctx, engagementId);
    if ("error" in loaded) return { success: false, error: loaded.error };
    const { engagement } = loaded;
    try {
      const frameworks = await completedFrameworks(ctx, engagementId);
      let gapInputs = "";
      if (engagement.analysisInputs) {
        try {
          const parsed = JSON.parse(engagement.analysisInputs) as Record<
            string,
            string
          >;
          gapInputs = Object.entries(parsed)
            .map(([testId, response]) => `${testId}: ${response}`)
            .join("\n");
        } catch {
          gapInputs = "";
        }
      }
      const result = await strategyPrompt(
        ctx,
        engagement,
        "hypothesis-driven strategic analysis",
        [
          `Company: ${sanitizeForLLM(engagement.company)}`,
          `Industry: ${sanitizeForLLM(engagement.industry)}`,
          engagement.question
            ? `Strategic question: ${sanitizeForLLM(engagement.question)}`
            : "",
          formatProblemForPrompt(parseProblemData(engagement.problemData)),
          `Hypotheses and current statuses:\n${formatHypotheses(engagement.hypothesisData)}`,
          frameworks ? `Completed framework analyses:\n${frameworks}` : "",
          engagement.analysisData
            ? `Existing analysis to preserve and revise:\n${sanitizeForLLM(engagement.analysisData)}`
            : "",
          gapInputs
            ? `Analyst-provided information for data gaps:\n${sanitizeForLLM(gapInputs)}`
            : "",
          await evidenceContext(ctx, engagementId),
          evidenceRules("next to the claim it supports"),
        ]
          .filter(Boolean)
          .join("\n"),
        "Create a decision-ready plan that accounts for each hypothesis and sub-hypothesis status. " +
          "Prioritize tests that quickly resolve feasibility gates and the strategic " +
          "question. Use the supplied frameworks as evidence, state assumptions, " +
          "identify missing data, and do not invent facts. Format the response as " +
          "Markdown using this structure consistently:\n\n" +
          "## Practical Test Plan\n" +
          "**Prioritization Logic:** Explain the order and why early tests matter.\n" +
          "**Data Gap Flag:** Explain how missing information is marked.\n\n" +
          "### [Hypothesis area] (priority rationale)\n" +
          "#### Test H1.1: [Short test name]\n" +
          "* **Analysis Method:** [method]\n" +
          "* **Steps:**\n  1. [specific action]\n  2. [specific action]\n" +
          "* **Required Data Sources:** [named sources]\n" +
          "* **Metrics:** [measurable indicators]\n" +
          "* **Support H1.1:** [observable result that supports the hypothesis]\n" +
          "* **Reject H1.1:** [observable result that rejects the hypothesis]\n" +
          "* 🟡 **Data Gap:** [specific missing information, when applicable]\n\n" +
          "Use the matching hypothesis IDs in test headings and criteria. Keep " +
          "steps concrete enough to assign to an analyst; make support/reject " +
          "thresholds measurable and mutually distinct. Treat hypothesis " +
          "statuses as binding: confirmed hypotheses are supported findings " +
          "and should not be retested without material residual uncertainty; " +
          "rejected hypotheses must not be presented as open or retested as " +
          "though undecided. If an existing test for a rejected hypothesis must " +
          "be retained, reframe it as an evidence or reversal-monitoring trigger. " +
          "Open/testing hypotheses need prioritized tests. Use saved evidence. Treat " +
          "the existing analysis as the full baseline: preserve every existing " +
          "test ID, method, step, data source, metric, and decision threshold " +
          "unless the new evidence requires a clear revision. Return the complete " +
          "revised report, not a summary or a list of changes. Incorporate analyst-" +
          "provided information, revise tests where it closes a gap, and call " +
          "out only the remaining unknowns.",
      );
      if (!result.trim()) {
        throw new Error(
          "The updated analysis was empty. Your previous analysis was kept.",
        );
      }
      // Preserve-existing-tests guard (server-side equivalent of the
      // client validateAnalysisRevision core check).
      if (engagement.analysisData) {
        const previousIds = [
          ...engagement.analysisData.matchAll(/Test\s+(H[\d.]+)\s*:/g),
        ].map(match => match[1]);
        const missing = [...new Set(previousIds)].filter(
          id => !result.includes(`Test ${id}:`),
        );
        if (missing.length > 0) {
          throw new Error(
            `The updated analysis omitted existing content for ${missing.join(", ")}. Your previous analysis was kept.`,
          );
        }
      }
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        analysisData: result,
      });
      return { success: true, dataGaps: extractDataGaps(result) };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});

// ─── Synthesis ────────────────────────────────────────────────

export const generateSynthesis = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    governingThought: v.optional(v.string()),
    keyLines: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId }) => {
    const loaded = await loadEditableEngagement(ctx, engagementId);
    if ("error" in loaded) return { success: false, error: loaded.error };
    const { engagement } = loaded;
    try {
      const frameworks = await completedFrameworks(ctx, engagementId);
      const response = await strategyPrompt(
        ctx,
        engagement,
        "Pyramid Principle strategic synthesis",
        [
          `Company: ${sanitizeForLLM(engagement.company)}`,
          `Industry: ${sanitizeForLLM(engagement.industry)}`,
          engagement.question
            ? `Strategic question: ${sanitizeForLLM(engagement.question)}`
            : "",
          formatProblemForPrompt(parseProblemData(engagement.problemData)),
          `Hypothesis tree: ${sanitizeForLLM(engagement.hypothesisData || "[]")}`,
          engagement.analysisData
            ? `Hypothesis testing analysis:\n${sanitizeForLLM(engagement.analysisData)}`
            : "",
          frameworks ? `Completed frameworks:\n${frameworks}` : "",
          await evidenceContext(ctx, engagementId),
          evidenceRules("in the supporting evidence note"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        "Create a concise, evidence-led Pyramid Principle synthesis that directly answers the strategic question. " +
          "The governing thought must be one decisive sentence. Provide exactly three mutually supporting key lines, " +
          "each with a short supporting evidence note grounded in the supplied hypotheses, analysis, or frameworks. " +
          "Identify uncertainty rather than inventing evidence. " +
          'Respond ONLY as JSON in this shape: {"governingThought":"...","keyLines":["...","...","..."]}.',
      );
      const result = parseJson(response) as {
        governingThought?: unknown;
        keyLines?: unknown;
      };
      if (
        typeof result.governingThought !== "string" ||
        !result.governingThought.trim() ||
        !Array.isArray(result.keyLines) ||
        result.keyLines.length !== 3 ||
        !result.keyLines.every(line => typeof line === "string" && line.trim())
      ) {
        throw new Error("AI returned an invalid synthesis structure.");
      }
      const next = {
        governingThought: result.governingThought,
        keyLines: result.keyLines as string[],
      };
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        synthesisData: JSON.stringify(next),
      });
      return { success: true, ...next };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});

// ─── Slides ───────────────────────────────────────────────────

export const generateSlides = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    slideTitles: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId }) => {
    const loaded = await loadEditableEngagement(ctx, engagementId);
    if ("error" in loaded) return { success: false, error: loaded.error };
    const { engagement } = loaded;
    try {
      const frameworks = await completedFrameworks(ctx, engagementId);
      const response = await strategyPrompt(
        ctx,
        engagement,
        "consulting communication and slide structure",
        [
          `Company: ${sanitizeForLLM(engagement.company)}`,
          `Industry: ${sanitizeForLLM(engagement.industry)}`,
          engagement.question
            ? `Strategic question: ${sanitizeForLLM(engagement.question)}`
            : "",
          formatProblemForPrompt(parseProblemData(engagement.problemData)),
          engagement.synthesisData
            ? `Pyramid synthesis: ${sanitizeForLLM(engagement.synthesisData)}`
            : "",
          engagement.analysisData
            ? `Hypothesis analysis: ${sanitizeForLLM(engagement.analysisData)}`
            : "",
          frameworks ? `Completed frameworks:\n${frameworks}` : "",
          await evidenceContext(ctx, engagementId),
          evidenceRules("in the slide body, with the source name in sources"),
        ]
          .filter(Boolean)
          .join("\n\n"),
        "Build a concise consulting-style strategy slide deck of 5 to 8 slides. " +
          "Every slide title must be an action title of 14 words or fewer that states the so-what. " +
          'Give each slide concise body content with specific supporting points. In sources, list only attached source documents (as "[S#] name") that actually support that slide; label any figure without a source as an estimate in the body. Do not invent data or citations; clearly identify evidence gaps. ' +
          'Respond ONLY as JSON in this shape: {"slides":[{"title":"Action title","body":"Supporting points","sources":["Source name"]}]}.',
      );
      const result = parseJson(response) as { slides?: unknown };
      if (!Array.isArray(result.slides) || result.slides.length < 3) {
        throw new Error("AI returned an invalid slide deck.");
      }
      const slides = result.slides.map(slide => {
        if (
          typeof slide !== "object" ||
          slide === null ||
          !("title" in slide) ||
          !("body" in slide) ||
          typeof (slide as { title: unknown }).title !== "string" ||
          typeof (slide as { body: unknown }).body !== "string" ||
          !(slide as { title: string }).title.trim() ||
          !(slide as { body: string }).body.trim()
        ) {
          throw new Error("AI returned a slide without a title or body.");
        }
        const item = slide as {
          title: string;
          body: string;
          sources?: unknown;
        };
        return {
          title: item.title,
          body: item.body,
          sources: Array.isArray(item.sources)
            ? item.sources.filter(
                (source): source is string => typeof source === "string",
              )
            : [],
        };
      });
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        communicationData: JSON.stringify({ slides }),
      });
      return { success: true, slideTitles: slides.map(slide => slide.title) };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
