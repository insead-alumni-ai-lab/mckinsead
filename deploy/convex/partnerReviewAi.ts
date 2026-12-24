/**
 * Partner review / red team (sprint 14) — AI generation action.
 *
 * A partner-level red-team review of the recommendation before the
 * final deck/memo, built from the confirmed clear problem (SCQ),
 * synthesis, analysis, slides, memo, frameworks and attached
 * sources. Auth/access-checked like other generation (owner/editor),
 * spends the engagement owner's AI config, persists to reviewData
 * with an upstream fingerprint so staleness is detectable.
 */
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action } from "./_generated/server";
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
import { fingerprintUpstream, parsePartnerReview } from "./partnerReview";
import {
  detectProblemLanguage,
  formatProblemForPrompt,
  parseProblemData,
} from "./problem";

const reviewValidator = v.object({
  language: v.union(v.literal("fr"), v.literal("en")),
  verdict: v.union(
    v.literal("ready"),
    v.literal("ready_with_fixes"),
    v.literal("not_ready"),
  ),
  rationale: v.string(),
  fragileAssumptions: v.array(
    v.object({
      assumption: v.string(),
      impact: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
      whyFragile: v.string(),
      citation: v.optional(v.string()),
    }),
  ),
  blindSpots: v.array(v.string()),
  boardQuestions: v.array(
    v.object({
      question: v.string(),
      suggestedAnswer: v.string(),
      citation: v.optional(v.string()),
    }),
  ),
  evidenceGaps: v.array(v.string()),
  killCriteria: v.array(v.string()),
  fixes: v.array(
    v.object({
      id: v.string(),
      text: v.string(),
      target: v.union(
        v.literal("synthesis"),
        v.literal("slides"),
        v.literal("memo"),
        v.literal("evidence"),
        v.literal("other"),
      ),
      status: v.union(
        v.literal("open"),
        v.literal("applied"),
        v.literal("dismissed"),
      ),
      dismissReason: v.optional(v.string()),
    }),
  ),
});

export const generatePartnerReview = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    review: v.optional(reviewValidator),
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
      engagement.synthesisData || engagement.communicationData,
    );
    if (!hasRecommendation) {
      return {
        success: false,
        error:
          "Complete the synthesis or slides first — the partner review judges an existing recommendation.",
      };
    }

    const problem = parseProblemData(engagement.problemData);
    const language =
      problem?.reformulation.language ??
      detectProblemLanguage(
        `${engagement.question ?? ""} ${engagement.company}`,
      );
    const fr = language === "fr";

    const frameworkData = await ctx.runQuery(
      api.frameworkData.listByEngagement,
      { engagementId },
    );
    const frameworks = frameworkData
      .filter(
        (item: { status: string; data: string }) =>
          item.status === "done" && item.data !== "{}",
      )
      .map(
        (item: { framework: string; data: string }) =>
          `${item.framework}: ${sanitizeForLLM(item.data).slice(0, 2500)}`,
      )
      .join("\n");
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

    const prompt = `You are a senior strategy partner doing a red-team review before a founder presents this recommendation to a board. Be direct and sceptical, plain language, no consulting jargon, no flattery. Your job is to find what breaks, not to rewrite the work.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}
${engagement.question ? `Strategic question: ${sanitizeForLLM(engagement.question)}` : ""}
${formatProblemForPrompt(problem)}
${engagement.synthesisData ? `Pyramid synthesis (the recommendation): ${sanitizeForLLM(engagement.synthesisData)}` : ""}
${engagement.analysisData ? `Hypothesis analysis:\n${sanitizeForLLM(engagement.analysisData).slice(0, 8000)}` : ""}
${engagement.communicationData ? `Slide deck: ${sanitizeForLLM(engagement.communicationData).slice(0, 6000)}` : ""}
${engagement.memoData ? `Decision memo: ${sanitizeForLLM(engagement.memoData).slice(0, 4000)}` : ""}
${frameworks ? `Completed frameworks:\n${frameworks}` : ""}

${evidenceContext}
${evidenceRules("in the citation field of the item")}

Structure:
- verdict: "ready" only if the recommendation is evidenced and defensible as-is; "ready_with_fixes" if sound but specific fixes are needed; "not_ready" if a core assumption or evidence gap undermines deciding now.
- rationale: 2-3 sentences a partner would say out loud.
- fragileAssumptions: 3-6 assumptions the recommendation depends on, each with impact (high/medium/low: how much the answer changes if it is wrong) and whyFragile. Citation "[S#]" only when a supplied source supports or contradicts it.
- blindSpots: 2-5 things the work ignores (competitor response, execution capacity, second-order effects, incentives…).
- boardQuestions: 3-5 toughest questions a sceptical board/investor will ask, each with a suggestedAnswer grounded ONLY in the work/sources above; if the honest answer is "we don't know yet", say so and name what would answer it.
- evidenceGaps: proof that must be obtained before deciding, phrased as concrete checks.
- killCriteria: observable conditions that would change or kill the recommendation.
- fixes: 3-8 concrete edits, each with target (synthesis/slides/memo/evidence/other) naming exactly what to change. No vague advice.

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language.
- NEVER invent facts, numbers or citations. Unsupported figures are estimates — label them as such or attack them as fragile.
- Judge only the work supplied; prefer naming an unknown over guessing.

Respond ONLY with valid JSON in this exact shape (no markdown):
{"language":"${language}","verdict":"ready_with_fixes","rationale":"…","fragileAssumptions":[{"assumption":"…","impact":"high","whyFragile":"…"}],"blindSpots":["…"],"boardQuestions":[{"question":"…?","suggestedAnswer":"…"}],"evidenceGaps":["…"],"killCriteria":["…"],"fixes":[{"text":"…","target":"slides"}]}`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(aiConfig, prompt);
      const review = parsePartnerReview(parseJsonResponse(raw), language);
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        reviewData: JSON.stringify({
          review,
          generatedAt: Date.now(),
          basedOn: fingerprintUpstream(engagement),
        }),
      });
      return { success: true, review };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
