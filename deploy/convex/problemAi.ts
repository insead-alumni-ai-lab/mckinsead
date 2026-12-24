/**
 * Clear problem reformulation (sprint 10) — AI action.
 *
 * First step of every engagement: the user's free-text description is
 * reformulated into Situation / Complications / Key Questions (plus
 * decision, constraints, success, unknowns), in the user's language.
 * The user edits and confirms (engagements.confirmProblem) before
 * SCQA or any generation. Auth/access-checked like other generation;
 * spends the engagement owner's AI config.
 */
import { v } from "convex/values";
import { api } from "./_generated/api";
import { action } from "./_generated/server";
import {
  buildInterviewPrompt,
  formatInterviewForPrompt,
  normalizeInterviewAnswers,
  parseInterviewData,
  parseInterviewQuestions,
} from "./interview";
import {
  callLLMPrompt,
  parseJsonResponse,
  resolveAiConfig,
  sanitizeForLLM,
} from "./llm";
import { templatePromptBlock } from "./decisionTemplates";
import { detectProblemLanguage, parseProblemReformulation } from "./problem";

const reformulationValidator = v.object({
  clearProblem: v.string(),
  situation: v.string(),
  complications: v.array(v.string()),
  keyQuestions: v.array(v.string()),
  decision: v.string(),
  constraints: v.array(v.string()),
  successCriteria: v.string(),
  unknowns: v.array(v.string()),
  language: v.union(v.literal("fr"), v.literal("en")),
});

export const reformulateProblem = action({
  args: {
    engagementId: v.id("engagements"),
    rawInput: v.string(),
    // JSON InterviewAnswer[] from the guided interview (sprint 11).
    interviewAnswers: v.optional(v.string()),
  },
  returns: v.object({
    success: v.boolean(),
    reformulation: v.optional(reformulationValidator),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId, rawInput, interviewAnswers }) => {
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
    const text = rawInput.trim().slice(0, 8000);
    if (!text)
      return { success: false, error: "Describe the situation first." };
    const language = detectProblemLanguage(text);
    const fr = language === "fr";
    // Sprint 11: guided-interview answers feed the reformulation.
    // Prefer answers passed by the client; fall back to persisted
    // interviewData so autopilot/resume works without re-asking.
    const storedInterview = parseInterviewData(engagement.interviewData);
    let interviewBlock = "";
    if (storedInterview) {
      let answers = storedInterview.answers;
      if (interviewAnswers) {
        try {
          answers = normalizeInterviewAnswers(
            storedInterview.questions,
            JSON.parse(interviewAnswers),
          );
        } catch {
          answers = storedInterview.answers;
        }
      }
      interviewBlock = formatInterviewForPrompt({
        ...storedInterview,
        answers,
      });
    }

    const prompt = `You help a founder/executive clarify their problem before any analysis. Most people don't know how to describe a problem: your job is to reformulate faithfully, not to solve it yet.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}
${engagement.geographies ? `Geographies: ${sanitizeForLLM(engagement.geographies)}` : ""}
${engagement.competitors ? `Competitors: ${sanitizeForLLM(engagement.competitors)}` : ""}

What the user said, in their own words:
"""
${sanitizeForLLM(text)}
"""
${interviewBlock ? `\n${sanitizeForLLM(interviewBlock)}\n` : ""}${templatePromptBlock(engagement.template, language) ? `\n${templatePromptBlock(engagement.template, language)}\n` : ""}
Reformulate into this exact structure:
- clearProblem: the whole problem in ONE clear sentence.
- situation: where they are today, stable context (2-4 sentences).
- complications: what changed, what hurts, what blocks (2-5 short items).
- keyQuestions: the key questions that must be answered to decide (2-5 questions, each ending with "?").
- decision: the decision they have to make, if one is implied (else "").
- constraints: limits they mentioned — money, time, team, rules (else []).
- successCriteria: what success would look like, in their terms (else "").
- unknowns: what we do NOT know yet, phrased as questions (2-5).

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language. Plain language, no consulting jargon.
- Preserve the user's facts exactly. NEVER invent company facts, numbers, dates, competitors or causes they did not state.
- Anything not stated goes to unknowns as a question — never fill gaps with plausible inventions.
- If the input is vague, keep the reformulation short and put the missing pieces in unknowns/keyQuestions.
- Do not propose solutions or recommendations yet.

Respond ONLY with valid JSON in this exact shape (no markdown):
{"clearProblem":"…","situation":"…","complications":["…"],"keyQuestions":["…?"],"decision":"…","constraints":["…"],"successCriteria":"…","unknowns":["…?"],"language":"${language}"}`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(aiConfig, prompt);
      const reformulation = parseProblemReformulation(
        parseJsonResponse(raw),
        language,
      );
      // Persist unconfirmed; the user edits/confirms in the UI.
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        problemData: JSON.stringify({
          rawInput: text,
          reformulation,
          confirmed: false,
        }),
      });
      return { success: true, reformulation };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});

const interviewQuestionValidator = v.object({
  id: v.string(),
  topic: v.union(
    v.literal("decision"),
    v.literal("changed"),
    v.literal("constraints"),
    v.literal("tried"),
    v.literal("success"),
    v.literal("stakeholders"),
  ),
  question: v.string(),
  why: v.string(),
  chips: v.array(v.string()),
});

/**
 * Sprint 11: guided interview before reformulation. Generates 3-4
 * targeted clarifying questions from the user's description, like a
 * consultant's first meeting, and persists them (answers empty) so
 * leaving/returning resumes the interview without re-spending.
 */
export const generateInterviewQuestions = action({
  args: {
    engagementId: v.id("engagements"),
    rawInput: v.string(),
  },
  returns: v.object({
    success: v.boolean(),
    questions: v.optional(v.array(interviewQuestionValidator)),
    language: v.optional(v.union(v.literal("fr"), v.literal("en"))),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId, rawInput }) => {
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
    const text = rawInput.trim().slice(0, 8000);
    if (!text)
      return { success: false, error: "Describe the situation first." };
    const language = detectProblemLanguage(text);
    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const raw = await callLLMPrompt(
        aiConfig,
        buildInterviewPrompt({
          company: sanitizeForLLM(engagement.company),
          industry: sanitizeForLLM(engagement.industry),
          geographies: engagement.geographies
            ? sanitizeForLLM(engagement.geographies)
            : undefined,
          competitors: engagement.competitors
            ? sanitizeForLLM(engagement.competitors)
            : undefined,
          rawInput: sanitizeForLLM(text),
          language,
          templateBlock:
            templatePromptBlock(engagement.template, language) || undefined,
        }),
      );
      const questions = parseInterviewQuestions(parseJsonResponse(raw));
      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        interviewData: JSON.stringify({
          rawInput: text,
          language,
          questions,
          answers: [],
          completed: false,
        }),
      });
      return { success: true, questions, language };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },
});
