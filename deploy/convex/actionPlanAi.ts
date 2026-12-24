/**
 * 90-day action plan + KPI tracking (sprint 15) — AI generation.
 *
 * Turns the recommendation into an execution plan like a real
 * mission: prioritised initiatives, 30/60/90 milestones, one KPI
 * per initiative, first-week actions. Auth/access-checked like
 * other generation (owner/editor), spends the engagement owner's
 * AI config, persists to planData with a fingerprint so staleness
 * is detectable. Regeneration keeps existing weekly check-ins.
 */
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action } from "./_generated/server";
import {
  fingerprintPlan,
  parseActionPlan,
  parseActionPlanData,
} from "./actionPlan";
import {
  buildEvidenceContext,
  type EvidenceSource,
  evidenceRules,
} from "./evidence";
import {
  callLLMPrompt,
  parseJsonResponse,
  resolveAiConfig,
  sanitizeForLLM,
} from "./llm";
import {
  detectProblemLanguage,
  formatProblemForPrompt,
  parseProblemData,
} from "./problem";

const levelValidator = v.union(
  v.literal("high"),
  v.literal("medium"),
  v.literal("low"),
);

const planValidator = v.object({
  language: v.union(v.literal("fr"), v.literal("en")),
  objective: v.string(),
  firstWeek: v.array(v.string()),
  initiatives: v.array(
    v.object({
      id: v.string(),
      title: v.string(),
      why: v.string(),
      impact: levelValidator,
      effort: levelValidator,
      owner: v.string(),
      status: v.union(
        v.literal("not_started"),
        v.literal("in_progress"),
        v.literal("done"),
        v.literal("blocked"),
      ),
      citation: v.optional(v.string()),
      milestones: v.array(
        v.object({
          horizon: v.union(v.literal(30), v.literal(60), v.literal(90)),
          text: v.string(),
          done: v.boolean(),
        }),
      ),
      kpi: v.object({
        metric: v.string(),
        baseline: v.string(),
        target: v.string(),
        cadence: v.string(),
      }),
      dependencies: v.array(v.string()),
      risks: v.array(v.string()),
    }),
  ),
});

export const generateActionPlan = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    plan: v.optional(planValidator),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId }) => {
    const engagement = await ctx.runQuery(api.engagements.get, {
      id: engagementId,
    });
    if (!engagement) return { success: false, error: "Engagement not found" };
    const role = await ctx.runQuery(api.collaboration.myRole, {
      engagementId,
    });
    if (role !== "owner" && role !== "editor") {
      return {
        success: false,
        error:
          "Only the owner or an editor can run generation. Ask the owner to upgrade your role.",
      };
    }
    const hasRecommendation = Boolean(
      engagement.synthesisData ||
        engagement.communicationData ||
        engagement.memoData,
    );
    if (!hasRecommendation) {
      return {
        success: false,
        error:
          "Complete the synthesis, slides or memo first — the action plan executes an existing recommendation.",
      };
    }

    const problem = parseProblemData(engagement.problemData);
    const language =
      problem?.reformulation.language ??
      detectProblemLanguage(
        `${engagement.question ?? ""} ${engagement.company}`,
      );
    const fr = language === "fr";

    const sources: EvidenceSource[] = await ctx.runQuery(
      internal.sources.listForPrompt,
      { engagementId },
    );
    const evidenceContext = buildEvidenceContext(
      sources.map(s => ({
        name: sanitizeForLLM(s.name),
        text: sanitizeForLLM(s.text),
      })),
    );

    const prompt = `You are a strategy consultant turning an agreed recommendation into a 90-day execution plan for a founder/executive. Concrete, sequenced, plain language, no consulting jargon. A real mission does not stop at the recommendation.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}
${engagement.question ? `Strategic question: ${sanitizeForLLM(engagement.question)}` : ""}
${formatProblemForPrompt(problem)}
${engagement.synthesisData ? `Pyramid synthesis (the recommendation): ${sanitizeForLLM(engagement.synthesisData)}` : ""}
${engagement.memoData ? `Decision memo: ${sanitizeForLLM(engagement.memoData).slice(0, 4000)}` : ""}
${engagement.reviewData ? `Partner review (fragile assumptions, evidence gaps, fixes — the plan must address the open ones): ${sanitizeForLLM(engagement.reviewData).slice(0, 4000)}` : ""}
${engagement.analysisData ? `Hypothesis analysis:\n${sanitizeForLLM(engagement.analysisData).slice(0, 6000)}` : ""}
${engagement.communicationData ? `Slide deck: ${sanitizeForLLM(engagement.communicationData).slice(0, 4000)}` : ""}

${evidenceContext}
${evidenceRules("in the citation field of the initiative")}

Structure:
- objective: what success looks like at day 90, one or two sentences, tied to the recommendation.
- firstWeek: 3-5 actions to start THIS week, each doable in days, no dependencies on later work.
- initiatives: 3-6 initiatives that execute the recommendation, each with:
  - title and why (one line linking it to the recommendation);
  - impact and effort (high/medium/low) for prioritisation;
  - owner: ALWAYS "___" (the user assigns real people; never invent a name or role-holder);
  - milestones at horizon 30, 60 and 90: observable deliverables, not activities ("10 paying pilots signed", not "work on sales");
  - kpi: ONE metric per initiative with baseline "___" and target "___" unless a supplied source gives the real figure (then cite it); cadence "weekly" unless the metric clearly needs another rhythm;
  - dependencies and risks: concrete, including evidence gaps from the partner review that this initiative must close;
  - citation "[S#]" only when a supplied source supports the initiative.

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language.
- NEVER invent owners, dates, baselines, targets or numbers. Unknowns are "___" placeholders the user fills in. Unsupported figures are estimates — label them as such.
- Sequence honestly: dependencies before dependents, evidence-closing steps early when the partner review flagged them.

Respond ONLY with valid JSON in this exact shape (no markdown):
{"language":"${language}","objective":"…","firstWeek":["…"],"initiatives":[{"title":"…","why":"…","impact":"high","effort":"medium","owner":"___","milestones":[{"horizon":30,"text":"…"},{"horizon":60,"text":"…"},{"horizon":90,"text":"…"}],"kpi":{"metric":"…","baseline":"___","target":"___","cadence":"weekly"},"dependencies":["…"],"risks":["…"]}]}`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(aiConfig, prompt);
      const plan = parseActionPlan(parseJsonResponse(raw), language);
      // Regeneration keeps the weekly check-in history: execution
      // tracking must survive a re-plan.
      const existing = parseActionPlanData(engagement.planData);
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        planData: JSON.stringify({
          plan,
          generatedAt: Date.now(),
          basedOn: fingerprintPlan(engagement),
          checkIns: existing?.checkIns ?? [],
        }),
      });
      return { success: true, plan };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
