/**
 * One-page decision memo (sprint 12) — AI generation action.
 *
 * Builds the memo from the engagement's existing work: confirmed
 * clear problem (Situation / Complications / Questions clés),
 * synthesis, analysis, slides, frameworks and attached sources.
 * Auth/access-checked like other generation (owner/editor),
 * spends the engagement owner's AI config, persists to memoData
 * for editing before export.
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
import { parseDecisionMemo } from "./memo";
import {
  detectProblemLanguage,
  formatProblemForPrompt,
  parseProblemData,
} from "./problem";

const memoValidator = v.object({
  title: v.string(),
  language: v.union(v.literal("fr"), v.literal("en")),
  recommendation: v.string(),
  situation: v.string(),
  complications: v.array(v.string()),
  keyQuestions: v.array(v.string()),
  evidence: v.array(
    v.object({ claim: v.string(), citation: v.optional(v.string()) }),
  ),
  estimates: v.array(v.string()),
  risks: v.array(v.string()),
  unknowns: v.array(v.string()),
  decisionNeeded: v.string(),
  nextSteps: v.array(
    v.object({ action: v.string(), owner: v.string(), date: v.string() }),
  ),
});

export const generateMemo = action({
  args: { engagementId: v.id("engagements") },
  returns: v.object({
    success: v.boolean(),
    memo: v.optional(memoValidator),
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
    const hasWork = Boolean(
      engagement.synthesisData ||
        engagement.analysisData ||
        engagement.communicationData,
    );
    if (!hasWork) {
      return {
        success: false,
        error:
          "Complete a synthesis, analysis or slides first — the memo is built from that work.",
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
          `${item.framework}: ${sanitizeForLLM(item.data).slice(0, 3000)}`,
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

    const prompt = `You write a ONE-PAGE decision memo a founder sends to a co-founder or board. Answer first, plain language, no consulting jargon. Everything must fit one page: be concise.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}
${engagement.question ? `Strategic question: ${sanitizeForLLM(engagement.question)}` : ""}
${formatProblemForPrompt(problem)}
${engagement.synthesisData ? `Pyramid synthesis: ${sanitizeForLLM(engagement.synthesisData)}` : ""}
${engagement.analysisData ? `Hypothesis analysis:\n${sanitizeForLLM(engagement.analysisData).slice(0, 8000)}` : ""}
${engagement.communicationData ? `Slide deck: ${sanitizeForLLM(engagement.communicationData).slice(0, 6000)}` : ""}
${frameworks ? `Completed frameworks:\n${frameworks}` : ""}

${evidenceContext}
${evidenceRules("in the citation field of the evidence item")}

Structure:
- title: short memo title naming the decision.
- recommendation: the answer first, 1-3 decisive sentences.
- situation / complications / keyQuestions: reuse the confirmed clear problem when supplied (lightly tightened for one page); otherwise derive from the work above.
- evidence: 3-5 key claims, each with citation "[S#]" ONLY when a supplied source supports it.
- estimates: figures/claims without a source, explicitly as estimates.
- risks: 2-4 risks of the recommendation.
- unknowns: open unknowns / data gaps, phrased plainly.
- decisionNeeded: the exact decision asked of the reader.
- nextSteps: 3-5 concrete steps; owner/date only if stated in the work, else "" (placeholders are added at render).

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language.
- NEVER invent facts, numbers, dates, owners or citations. Unsupported figures go to estimates, labelled.
- Prefer naming an unknown over guessing.

Respond ONLY with valid JSON in this exact shape (no markdown):
{"title":"…","language":"${language}","recommendation":"…","situation":"…","complications":["…"],"keyQuestions":["…?"],"evidence":[{"claim":"…","citation":"[S1]"}],"estimates":["…"],"risks":["…"],"unknowns":["…"],"decisionNeeded":"…","nextSteps":[{"action":"…","owner":"","date":""}]}`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(aiConfig, prompt);
      const memo = parseDecisionMemo(parseJsonResponse(raw), language);
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        memoData: JSON.stringify({ memo, generatedAt: Date.now() }),
      });
      return { success: true, memo };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
