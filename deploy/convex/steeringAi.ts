/**
 * Steering committee pack (sprint 20) — AI summary.
 *
 * The pre-read itself is deterministic (steering.ts): every figure
 * traces to a KPI check-in, a milestone tick or a stored document.
 * This action only writes the short narrative summary on top of
 * those facts, under the same evidence rules as every generation:
 * cite [S#], label estimates, never invent numbers, mirror the
 * engagement language. Owner/editor only, owner's AI config.
 */
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action } from "./_generated/server";
import { parseActionPlanData } from "./actionPlan";
import {
  buildEvidenceContext,
  type EvidenceSource,
  evidenceRules,
} from "./evidence";
import { callLLMPrompt, resolveAiConfig, sanitizeForLLM } from "./llm";
import { parseMemoData } from "./memo";
import { parsePartnerReviewData } from "./partnerReview";
import {
  buildPreRead,
  emptySteeringData,
  parseSteeringData,
  renderSteeringMarkdown,
} from "./steering";

export const generateSteeringSummary = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    summary: v.optional(v.string()),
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
    const planData = parseActionPlanData(engagement.planData);
    if (!planData) {
      return {
        success: false,
        error:
          "Generate the 90-day action plan first — the steering committee steers its execution.",
      };
    }

    const steering =
      parseSteeringData(engagement.committeeData) ??
      emptySteeringData(planData.plan.language);
    const review = parsePartnerReviewData(engagement.reviewData)?.review;
    const memo = parseMemoData(engagement.memoData)?.memo;
    const preRead = buildPreRead({ planData, steering, review, memo });
    const language = planData.plan.language;
    const fr = language === "fr";
    // The deterministic pack is the ground truth for the summary.
    const pack = renderSteeringMarkdown({
      preRead,
      steering: { ...steering, summary: undefined },
      company: engagement.company,
    });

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

    const prompt = `You are a strategy consultant writing the short summary at the top of a weekly steering committee pre-read for a founder/executive. Plain language, no consulting jargon, answer first.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}

Deterministic pre-read (ground truth — every figure in it comes from recorded KPI check-ins, milestone ticks or stored documents):
${sanitizeForLLM(pack).slice(0, 8000)}
${memo ? `Decision memo recommendation: ${sanitizeForLLM(memo.recommendation)}` : ""}
${review ? `Partner review verdict: ${review.verdict} — ${sanitizeForLLM(review.rationale)}` : ""}

${evidenceContext}
${evidenceRules("inline in the summary")}

Write 4-7 sentences covering, in order: where execution stands vs the 90-day objective, the KPI movements that matter, what is blocked and who must unblock it, and the decisions the committee must take. If no KPI check-in was recorded in the period, say so plainly — that is the first problem to fix.

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language.
- Use ONLY figures present in the pre-read above or in a cited source [S#]. NEVER invent numbers, owners, dates or progress. A placeholder "___" means unknown — say it is still to be filled, do not guess it.
- No headings, no bullet list, no markdown. Plain sentences only.`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(aiConfig, prompt);
      const summary = raw
        .trim()
        .replace(/^#+\s*/gm, "")
        .slice(0, 4000);
      if (!summary) throw new Error("Empty summary from the model.");
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        committeeData: JSON.stringify({
          ...steering,
          language,
          summary,
          summaryAt: Date.now(),
          editedAt: Date.now(),
        }),
      });
      return { success: true, summary };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
