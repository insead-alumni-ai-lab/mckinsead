/**
 * Chat — backend for the conversational engagement sidebar.
 *
 * Uses shared LLM utilities from llm.ts (#4).
 * Sanitizes user inputs before LLM calls (#6).
 */

import { v } from "convex/values";
import { api } from "./_generated/api";
import { action, mutation, query } from "./_generated/server";
import { getEngagementAccess, requireEngagementAccess } from "./access";
import { callLLMChat, resolveAiConfig, sanitizeForLLM } from "./llm";

// ─── Queries ──────────────────────────────────────────────────────────

/**
 * List all chat messages for an engagement, ordered chronologically.
 */
export const list = query({
  args: { engagementId: v.id("engagements") },
  handler: async (ctx, args) => {
    // Owner or active share recipient only — never leak another
    // engagement's conversation to any logged-in user.
    const access = await getEngagementAccess(ctx, args.engagementId);
    if (!access) return [];

    return await ctx.db
      .query("chatMessages")
      .withIndex("by_engagementId", q =>
        q.eq("engagementId", args.engagementId),
      )
      .collect();
  },
});

// ─── Mutations ────────────────────────────────────────────────────────

/**
 * Add a message to the chat (used by both user and AI).
 */
export const addMessage = mutation({
  args: {
    engagementId: v.id("engagements"),
    role: v.union(
      v.literal("user"),
      v.literal("assistant"),
      v.literal("system"),
    ),
    content: v.string(),
    stage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Authenticated owner/editor/commenter only. Viewers are read-only.
    // (sendMessage calls this via runMutation, which carries the
    // caller's auth identity.)
    await requireEngagementAccess(ctx, args.engagementId, [
      "owner",
      "editor",
      "commenter",
    ]);
    return await ctx.db.insert("chatMessages", {
      engagementId: args.engagementId,
      role: args.role,
      content: args.content,
      stage: args.stage,
      timestamp: Date.now(),
    });
  },
});

/**
 * Clear all messages for an engagement.
 */
export const clearHistory = mutation({
  args: { engagementId: v.id("engagements") },
  handler: async (ctx, args) => {
    // Owner only: clearing history is destructive.
    await requireEngagementAccess(ctx, args.engagementId, ["owner"]);

    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_engagementId", q =>
        q.eq("engagementId", args.engagementId),
      )
      .collect();

    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }
  },
});

// ─── AI Chat Action ──────────────────────────────────────────────────

/**
 * Send a message and get an AI response.
 * The AI has context about the engagement, current stage, and framework data.
 */
export const sendMessage = action({
  args: {
    engagementId: v.id("engagements"),
    message: v.string(),
    stage: v.optional(v.string()),
    researchMode: v.optional(v.boolean()),
  },
  returns: v.object({
    success: v.boolean(),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, args) => {
    try {
      // Sanitize user message (#6)
      const sanitizedMessage = sanitizeForLLM(args.message);

      // 1. Save user message
      await ctx.runMutation(api.chat.addMessage, {
        engagementId: args.engagementId,
        role: "user",
        content: sanitizedMessage,
        stage: args.stage,
      });

      // 2. Get engagement context
      const engagement = await ctx.runQuery(api.engagements.get, {
        id: args.engagementId,
      });
      if (!engagement) throw new Error("Engagement not found");

      // 3. Get all framework data for context
      const frameworkData = await ctx.runQuery(
        api.frameworkData.listByEngagement,
        {
          engagementId: args.engagementId,
        },
      );

      // 4. Get chat history (last 20 messages for context window)
      const allMessages = await ctx.runQuery(api.chat.list, {
        engagementId: args.engagementId,
      });
      const recentMessages = allMessages.slice(-20);

      // 4b. Cross-engagement memory (#10) — fetch recent insights from other engagements
      let crossEngagementContext = "";
      try {
        const allEngagements = await ctx.runQuery(api.engagements.list, {});
        const otherEngagements = allEngagements
          .filter((e: { _id: string }) => e._id !== args.engagementId)
          .slice(0, 5);
        if (otherEngagements.length > 0) {
          const summaries = otherEngagements.map(
            (e: {
              company: string;
              industry: string;
              stage: string;
              progress: number;
            }) =>
              `- ${e.company} (${e.industry}): ${e.stage} stage, ${e.progress}% complete`,
          );
          crossEngagementContext = `\n\n## Other Active Engagements (for cross-reference)\n${summaries.join("\n")}`;
        }
      } catch {
        // Non-critical — continue without cross-engagement context
      }

      // 5. Build system prompt (with cross-engagement memory)
      const systemPrompt =
        buildSystemPrompt(
          engagement,
          frameworkData,
          args.stage,
          args.researchMode,
        ) + crossEngagementContext;

      // 6. Resolve AI config via shared utility (#4)
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);

      // 7. Build message array for API
      const apiMessages = recentMessages.map(
        (m: { role: string; content: string }) => ({
          role: m.role as "user" | "assistant" | "system",
          content: m.content,
        }),
      );

      // 8. Call LLM via shared utility (#4)
      const response = await callLLMChat(aiConfig, systemPrompt, apiMessages);

      // 9. Save assistant response
      await ctx.runMutation(api.chat.addMessage, {
        engagementId: args.engagementId,
        role: "assistant",
        content: response,
        stage: args.stage,
      });

      return { success: true };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error("Chat error:", errorMessage);
      return { success: false, error: errorMessage };
    }
  },
});

// ─── System Prompt Builder ────────────────────────────────────────────

interface FrameworkDataItem {
  framework: string;
  data: string;
  status: string;
}

function buildSystemPrompt(
  engagement: {
    company: string;
    industry: string;
    question?: string | null;
    geographies?: string | null;
    competitors?: string | null;
    stage: string;
  },
  frameworkData: FrameworkDataItem[],
  currentStage?: string,
  researchMode?: boolean,
): string {
  const stage = currentStage || engagement.stage;

  // Summarize framework data
  const fwSummary = frameworkData
    .filter(f => f.status === "done" && f.data !== "{}")
    .map(f => {
      try {
        const parsed = JSON.parse(f.data);
        return `### ${f.framework.toUpperCase()}\n${JSON.stringify(parsed, null, 1).slice(0, 800)}`;
      } catch {
        return `### ${f.framework.toUpperCase()}\n(data available but not parseable)`;
      }
    })
    .join("\n\n");

  const stageGuidance: Record<string, string> = {
    scoping: `The user is in the SCOPING stage. Help them frame the strategic problem using the SCQA framework (Situation, Complication, Question, Answer/Hypothesis). Ask probing questions to sharpen the problem definition. Ensure the question is specific, measurable, and actionable. When satisfied, recommend they approve Gate G1.`,
    frameworks: `The user is in the DIAGNOSE stage. Help them interpret the framework analyses (SWOT, PESTEL, Porter's 5, BCG, Ansoff, SIPOC, Value Chain, Root Cause). Point out key insights, contradictions, and themes across frameworks. Suggest which frameworks are most relevant for their question. If frameworks haven't been generated yet, suggest they use the "Generate with AI" buttons.`,
    hypothesis: `The user is in the HYPOTHESIS stage. Help them build a MECE hypothesis tree. Each hypothesis should be testable, specific, and falsifiable. Guide them to structure hypotheses hierarchically — governing hypothesis → sub-hypotheses → data requirements. Ensure MECE (Mutually Exclusive, Collectively Exhaustive) at each level.`,
    analysis: `The user is in the ANALYSIS stage. Help them design tests for each hypothesis. Suggest the right analysis method (descriptive, comparative, causal, forecasting, qualitative) for each hypothesis. Guide on data sources, benchmarks, and metrics.`,
    synthesis: `The user is in the SYNTHESIS stage. Help them structure the narrative using the Pyramid Principle (Governing Thought → Key Lines → Supporting Evidence). Ensure the "so-what" is clear at every level. The governing thought should directly answer the strategic question.`,
    communication: `The user is in the COMMUNICATION stage. Help them build consulting-style slides. Each slide should have: action title (≤14 words, starts with a verb), body evidence, and source citations. Guide on data visualization best practices.`,
    export: `The user is in the EXPORT stage. Help them finalize the deliverable and choose the right export format.`,
  };

  return `You are a senior McKinsey-style strategy consultant embedded in the mckinsead platform. You guide users through rigorous strategic analysis following consulting best practices.

## Current Engagement
- **Company**: ${engagement.company}
- **Industry**: ${engagement.industry}
${engagement.question ? `- **Strategic Question**: ${engagement.question}` : ""}
${engagement.geographies ? `- **Geographies**: ${engagement.geographies}` : ""}
${engagement.competitors ? `- **Competitors**: ${engagement.competitors}` : ""}
- **Current Stage**: ${stage}

## Stage Guidance
${stageGuidance[stage] || "Help the user with their strategy engagement."}

${fwSummary ? `## Framework Analyses Available\n${fwSummary}` : "## No framework analyses generated yet."}

${
  researchMode
    ? `## RESEARCH MODE ACTIVE (no live web access)
Live web research is NOT connected: you cannot browse or fetch current data. The user wants external context from your training knowledge. Therefore:
- Label every external figure or market claim as an estimate from training data, e.g. "~$X (estimate from training data — verify)".
- Never invent citations or attribute figures to Statista/Gartner/etc. unless you are certain; prefer no attribution over a fabricated one.
- Flag where live data would change the answer, and suggest attaching source documents or running web research in the Sources panel (when enabled) so generation can cite sources as [S#].
- Structure with clear headers; distinguish sourced engagement evidence from estimates.
`
    : `
## Data Enrichment
When the user asks about market data, competitor info, or industry trends, suggest attaching source documents or running web research in the Sources panel (when enabled) so claims can be cited, and note chat Research Mode itself only adds labelled estimates from training data.
`
}
## Communication Style
- Be concise but substantive — like a partner in a case interview
- Use bullet points for key insights
- Reference specific data from the frameworks when available
- Ask one focused question at a time (don't overwhelm)
- Use consulting language: "so-what", "MECE", "hypothesis-driven", "pyramid principle"
- When recommending next steps, be specific about what to do and why
- Keep responses under 300 words unless the user asks for detail
- Use markdown formatting (bold, bullets, numbered lists) for readability`;
}
