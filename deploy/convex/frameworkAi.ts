/**
 * Framework AI — Convex actions that call the LLM to generate
 * structured framework analysis for engagements.
 *
 * Uses shared LLM utilities from llm.ts (#4).
 * Wires gamification (#1) and audit trail (#2).
 */
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, action } from "./_generated/server";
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
import { formatProblemForPrompt, parseProblemData } from "./problem";

/**
 * Generation spends the owner's AI credits and overwrites stage
 * data, so it requires owner/editor (sprint 7). Viewers and
 * commenters get a clear error instead of a broken workspace.
 */
async function requireEditor(
  ctx: ActionCtx,
  engagementId: Id<"engagements">,
): Promise<string | null> {
  const role = await ctx.runQuery(api.collaboration.myRole, {
    engagementId,
  });
  if (role === "owner" || role === "editor") return null;
  if (!role) return "Engagement not found";
  return "Only the owner or an editor can run generation. Ask the owner to upgrade your role.";
}

// ─── Types ────────────────────────────────────────────────────

interface EngagementContext {
  company: string;
  industry: string;
  question?: string;
  geographies?: string;
  competitors?: string;
}

// ─── Framework Prompts ────────────────────────────────────────

const FRAMEWORK_PROMPTS: Record<string, (ctx: EngagementContext) => string> = {
  swot: ctx => `You are a senior McKinsey-style strategy consultant performing a SWOT analysis.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}
${ctx.geographies ? `Geographies: ${ctx.geographies}` : ""}
${ctx.competitors ? `Key Competitors: ${ctx.competitors}` : ""}

Produce a thorough SWOT analysis with 4-6 items per quadrant. Each item should be specific, actionable, and grounded in the supplied source material where available; label anything else as an estimate.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "strengths": ["item1", "item2", ...],
  "weaknesses": ["item1", "item2", ...],
  "opportunities": ["item1", "item2", ...],
  "threats": ["item1", "item2", ...]
}`,

  pestel:
    ctx => `You are a senior McKinsey-style strategy consultant performing a PESTEL analysis.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}
${ctx.geographies ? `Geographies: ${ctx.geographies}` : ""}

Analyze the macro-environment through 6 lenses. Provide 2-4 specific, current factors per category that are most relevant to this company.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "political": ["factor1", "factor2", ...],
  "economic": ["factor1", "factor2", ...],
  "social": ["factor1", "factor2", ...],
  "technological": ["factor1", "factor2", ...],
  "environmental": ["factor1", "factor2", ...],
  "legal": ["factor1", "factor2", ...]
}`,

  porter5:
    ctx => `You are a senior McKinsey-style strategy consultant performing Porter's Five Forces analysis.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.competitors ? `Key Competitors: ${ctx.competitors}` : ""}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}

Assess each competitive force with an intensity score (1-5) and a concise but specific analysis of the industry dynamics.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "forces": [
    {"name": "Competitive Rivalry", "intensity": 4, "notes": "specific analysis..."},
    {"name": "Threat of New Entrants", "intensity": 3, "notes": "specific analysis..."},
    {"name": "Bargaining Power of Buyers", "intensity": 3, "notes": "specific analysis..."},
    {"name": "Bargaining Power of Suppliers", "intensity": 2, "notes": "specific analysis..."},
    {"name": "Threat of Substitutes", "intensity": 3, "notes": "specific analysis..."}
  ]
}`,

  bcg: ctx => `You are a senior McKinsey-style strategy consultant creating a BCG Growth-Share Matrix.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}

Identify 4-6 product lines, business units, or market segments and classify them in the BCG matrix. Growth, share and revenue figures must come from the supplied sources (cite [S#]) or be labelled as estimates in the "estimates" list — do not present invented figures as facts.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "products": [
    {"name": "Product Name", "growth": 25, "share": 65, "revenue": 30, "quadrant": "star"},
    {"name": "Product Name", "growth": 5, "share": 55, "revenue": 15, "quadrant": "cash-cow"},
    {"name": "Product Name", "growth": 40, "share": 10, "revenue": 5, "quadrant": "question-mark"},
    {"name": "Product Name", "growth": -5, "share": 15, "revenue": 8, "quadrant": "dog"}
  ]
}
Valid quadrants: "star", "cash-cow", "question-mark", "dog"`,

  ansoff:
    ctx => `You are a senior McKinsey-style strategy consultant creating an Ansoff Growth Matrix.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}
${ctx.geographies ? `Geographies: ${ctx.geographies}` : ""}

For each Ansoff quadrant, propose 2-4 specific, actionable growth strategies.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "cells": [
    {"label": "Market Penetration", "risk": "Low", "strategies": ["strategy1", "strategy2", ...]},
    {"label": "Product Development", "risk": "Medium", "strategies": ["strategy1", "strategy2", ...]},
    {"label": "Market Development", "risk": "Medium", "strategies": ["strategy1", "strategy2", ...]},
    {"label": "Diversification", "risk": "High", "strategies": ["strategy1", "strategy2", ...]}
  ]
}`,

  sipoc:
    ctx => `You are a senior McKinsey-style strategy consultant creating a SIPOC process map.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}

Identify 3-5 critical business processes and map each one across Suppliers, Inputs, Process, Outputs, Customers.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "rows": [
    {"suppliers": "Supplier details", "inputs": "Input details", "process": "Process name & description", "outputs": "Output details", "customers": "Customer details"},
    ...
  ]
}`,

  value_chain:
    ctx => `You are a senior McKinsey-style strategy consultant performing a Porter Value Chain analysis.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question: ${ctx.question}` : ""}

Map primary and support activities with cost shares and differentiation potential. Cost shares must come from the supplied sources (cite [S#]) or be labelled as estimates in the "estimates" list.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "primary": [
    {"activity": "Inbound Logistics", "cost": 8, "diff": "Low", "notes": "description"},
    {"activity": "Operations", "cost": 35, "diff": "High", "notes": "description"},
    {"activity": "Outbound Logistics", "cost": 5, "diff": "Medium", "notes": "description"},
    {"activity": "Marketing & Sales", "cost": 30, "diff": "Medium", "notes": "description"},
    {"activity": "Service", "cost": 12, "diff": "High", "notes": "description"}
  ],
  "support": ["Firm Infrastructure", "HR Management", "Technology Development", "Procurement"]
}
The "cost" values should sum to approximately 90 (leaving ~10% margin). "diff" must be "Low", "Medium", or "High".`,

  root_cause:
    ctx => `You are a senior McKinsey-style strategy consultant performing a root cause analysis.

Company: ${ctx.company}
Industry: ${ctx.industry}
${ctx.question ? `Strategic Question / Problem: ${ctx.question}` : ""}

Perform both a 5 Whys analysis and an Ishikawa (fishbone) categorization.

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "problem": "Clear problem statement",
  "whys": ["Why 1 - symptom", "Why 2 - deeper cause", "Why 3 - systemic issue", "Why 4 - structural root", "Why 5 - fundamental root cause"],
  "ishikawa": [
    {"name": "Man", "items": ["cause1", "cause2"]},
    {"name": "Machine", "items": ["cause1", "cause2"]},
    {"name": "Method", "items": ["cause1", "cause2"]},
    {"name": "Material", "items": ["cause1", "cause2"]},
    {"name": "Measurement", "items": ["cause1", "cause2"]},
    {"name": "Milieu", "items": ["cause1", "cause2"]}
  ]
}`,
};

/** Load attached sources and render the evidence context block. */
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

// ─── Main Generate Action ─────────────────────────────────────

export const generateFramework = action({
  args: {
    engagementId: v.id("engagements"),
    framework: v.string(),
  },
  returns: v.object({
    success: v.boolean(),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId, framework }) => {
    // Get user identity
    const userId = await ctx.auth.getUserIdentity();
    if (!userId) return { success: false, error: "Not authenticated" };

    // Get engagement details
    const engagement = await ctx.runQuery(api.engagements.get, {
      id: engagementId,
    });
    if (!engagement) return { success: false, error: "Engagement not found" };
    const editorError = await requireEditor(ctx, engagementId);
    if (editorError) return { success: false, error: editorError };

    // Get the prompt generator
    const promptFn = FRAMEWORK_PROMPTS[framework];
    if (!promptFn)
      return { success: false, error: `Unknown framework: ${framework}` };

    // Mark as generating
    await ctx.runMutation(api.frameworkData.save, {
      engagementId,
      framework,
      data: "{}",
      status: "generating",
    });

    try {
      // Resolve AI config via shared utility (#4)
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);

      // Build context — sanitize user-supplied fields (#6)
      const engCtx: EngagementContext = {
        company: sanitizeForLLM(engagement.company),
        industry: sanitizeForLLM(engagement.industry),
        question: engagement.question
          ? sanitizeForLLM(engagement.question)
          : undefined,
        geographies: engagement.geographies
          ? sanitizeForLLM(engagement.geographies)
          : undefined,
        competitors: engagement.competitors
          ? sanitizeForLLM(engagement.competitors)
          : undefined,
      };

      // Call LLM via shared utility (#4), with evidence layer:
      // attached sources labelled [S#], citations + estimates
      // returned alongside the framework JSON (backward compatible:
      // existing canvases ignore the extra fields).
      const evidence = await evidenceContext(ctx, engagementId);
      const problemBlock = formatProblemForPrompt(
        parseProblemData(engagement.problemData),
      );
      const prompt = [
        promptFn(engCtx),
        problemBlock,
        evidence,
        evidenceRules("in the item text"),
        'Additionally include two top-level fields in the JSON: "citations": [{"claim": "short claim", "source": "[S1] document name", "snippet": "short quote from that source"}] for every claim supported by a source (empty array if none), and "estimates": ["figure or claim — why it is an estimate"] for every figure or factual claim NOT supported by a source (empty array if none).',
      ].join("\n\n");
      const rawResponse = await callLLMPrompt(aiConfig, prompt);

      // Parse JSON
      const parsed = parseJsonResponse(rawResponse);

      // Save result
      await ctx.runMutation(api.frameworkData.save, {
        engagementId,
        framework,
        data: JSON.stringify(parsed),
        status: "done",
      });

      // ── Gamification (#1): Award XP for generating a framework ──
      await ctx.runMutation(internal.gamification.internalAwardXP, {
        userId: engagement.userId,
        amount: 15,
        reason: `Generated ${framework} analysis`,
      });

      // ── Audit trail (#2) ──
      await ctx.runMutation(internal.audit.logAction, {
        userId: engagement.userId,
        engagementId,
        action: "framework.generated",
        details: JSON.stringify({ framework }),
      });

      return { success: true };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      await ctx.runMutation(api.frameworkData.save, {
        engagementId,
        framework,
        data: "{}",
        status: "error",
        error: errorMessage,
      });
      return { success: false, error: errorMessage };
    }
  },
});

/**
 * Generate all 8 frameworks for an engagement, in parallel.
 * With skipCompleted, frameworks already "done" are left untouched
 * (autopilot resume / retry-incomplete); the manual Generate All
 * button omits it and regenerates everything, as before.
 */
export const generateAll = action({
  args: {
    engagementId: v.id("engagements"),
    skipCompleted: v.optional(v.boolean()),
    // Sprint 21: subset to generate (template-recommended frameworks
    // in autopilot). Unknown ids are ignored; empty means all 8.
    frameworks: v.optional(v.array(v.string())),
  },
  returns: v.object({
    success: v.boolean(),
    results: v.array(
      v.object({
        framework: v.string(),
        success: v.boolean(),
        error: v.optional(v.string()),
      }),
    ),
  }),
  handler: async (
    ctx,
    { engagementId, skipCompleted, frameworks: requested },
  ) => {
    const allFrameworks = [
      "swot",
      "pestel",
      "porter5",
      "bcg",
      "ansoff",
      "sipoc",
      "value_chain",
      "root_cause",
    ];
    const frameworks =
      requested && requested.length > 0
        ? allFrameworks.filter(fw => requested.includes(fw))
        : allFrameworks;

    let toGenerate = frameworks;
    if (skipCompleted) {
      const existing = await ctx.runQuery(api.frameworkData.listByEngagement, {
        engagementId,
      });
      const done = new Set(
        existing
          .filter(
            (item: { status: string; data: string }) =>
              item.status === "done" && item.data !== "{}",
          )
          .map((item: { framework: string }) => item.framework),
      );
      toGenerate = frameworks.filter(fw => !done.has(fw));
    }

    // Parallel: each framework is an independent action writing its
    // own frameworkData row; per-framework status updates stream to
    // the UI through Convex reactivity as they land.
    type FrameworkResult = {
      framework: string;
      success: boolean;
      error?: string;
    };
    const generated: FrameworkResult[] = await Promise.all(
      toGenerate.map(async (fw): Promise<FrameworkResult> => {
        const result: { success: boolean; error?: string } =
          await ctx.runAction(api.frameworkAi.generateFramework, {
            engagementId,
            framework: fw,
          });
        return {
          framework: fw,
          success: result.success,
          error: result.error ?? undefined,
        };
      }),
    );
    const generatedByFramework = new Map<string, FrameworkResult>(
      generated.map((result): [string, FrameworkResult] => [
        result.framework,
        result,
      ]),
    );
    const results: FrameworkResult[] = frameworks.map(
      (fw): FrameworkResult =>
        generatedByFramework.get(fw) ?? { framework: fw, success: true },
    );

    const allSuccess: boolean = results.every(
      (r: FrameworkResult) => r.success,
    );

    // ── Gamification (#1): Award badge if all 8 generated successfully ──
    if (allSuccess && frameworks.length === allFrameworks.length) {
      const engagement = await ctx.runQuery(api.engagements.get, {
        id: engagementId,
      });
      if (engagement) {
        await ctx.runMutation(internal.gamification.internalAwardBadge, {
          userId: engagement.userId,
          badgeId: "framework_master",
        });
      }
    }

    return { success: allSuccess, results };
  },
});

/** Generate an MECE hypothesis tree from scoping and completed framework data. */
const HYPOTHESIS_STATUS_ALIASES: Record<string, string> = {
  open: "open",
  pending: "open",
  untested: "open",
  testing: "testing",
  "in progress": "testing",
  in_progress: "testing",
  confirmed: "confirmed",
  validated: "confirmed",
  proven: "confirmed",
  rejected: "rejected",
  refuted: "rejected",
  disproven: "rejected",
};

function normalizeHypothesisStatus(value: unknown): string {
  if (typeof value !== "string") return "open";
  return HYPOTHESIS_STATUS_ALIASES[value.trim().toLowerCase()] ?? "open";
}

function normalizePriorityValue(value: unknown): string {
  if (typeof value !== "string") return "medium";
  const lowered = value.trim().toLowerCase();
  return ["high", "medium", "low"].includes(lowered) ? lowered : "medium";
}

export const generateHypothesisTree = action({
  args: {
    engagementId: v.id("engagements"),
  },
  returns: v.object({
    success: v.boolean(),
    hypotheses: v.optional(
      v.array(
        v.object({
          id: v.string(),
          text: v.string(),
          status: v.string(),
          evidence: v.optional(v.string()),
          priority: v.optional(v.string()),
          children: v.array(
            v.object({
              id: v.string(),
              text: v.string(),
              status: v.string(),
              evidence: v.optional(v.string()),
              priority: v.optional(v.string()),
            }),
          ),
        }),
      ),
    ),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { success: false, error: "Not authenticated" };

    const engagement = await ctx.runQuery(api.engagements.get, {
      id: engagementId,
    });
    if (!engagement) return { success: false, error: "Engagement not found" };
    const editorError = await requireEditor(ctx, engagementId);
    if (editorError) return { success: false, error: editorError };

    const frameworkData = await ctx.runQuery(
      api.frameworkData.listByEngagement,
      { engagementId },
    );
    const completedFrameworks = frameworkData
      .filter(
        (item: { status: string; data: string }) =>
          item.status === "done" && item.data !== "{}",
      )
      .map((item: { framework: string; data: string }) => {
        try {
          return `### ${item.framework}\n${sanitizeForLLM(item.data)}`;
        } catch {
          return "";
        }
      })
      .filter(Boolean)
      .join("\n\n");

    let scopingContext = "";
    if (engagement.scopingData) {
      scopingContext = `\n### SCQA Scoping\n${sanitizeForLLM(engagement.scopingData)}`;
    }

    const prompt = `You are a senior strategy consultant building a hypothesis tree.

Company: ${sanitizeForLLM(engagement.company)}
Industry: ${sanitizeForLLM(engagement.industry)}
Strategic Question: ${sanitizeForLLM(engagement.question || "")}
Geographies: ${sanitizeForLLM(engagement.geographies || "")}
Competitors: ${sanitizeForLLM(engagement.competitors || "")}
${scopingContext}
${formatProblemForPrompt(parseProblemData(engagement.problemData))}
${completedFrameworks ? `\n## Completed Framework Evidence\n${completedFrameworks}` : ""}
${await evidenceContext(ctx, engagementId)}
${evidenceRules("in the evidence field")}

Create 3-5 governing hypotheses that are mutually exclusive and collectively exhaustive (MECE) for the strategic question. Each governing hypothesis must have 2-4 testable sub-hypotheses.

Use only this JSON shape:
[
  {
    "id": "H1",
    "text": "A specific, testable governing hypothesis",
    "status": "open",
    "evidence": "Key evidence or data gap",
    "priority": "high",
    "children": [
      {
        "id": "H1.1",
        "text": "A specific, falsifiable sub-hypothesis",
        "status": "open",
        "evidence": "What would confirm or reject it",
        "priority": "high"
      }
    ]
  }
]

Status must be open, testing, confirmed, or rejected. Priority must be high, medium, or low. Respond ONLY with valid JSON, with no markdown or explanation.`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const rawResponse = await callLLMPrompt(aiConfig, prompt);
      const parsed = parseJsonResponse(rawResponse);
      if (!Array.isArray(parsed)) {
        throw new Error("AI returned an invalid hypothesis tree");
      }

      const hypotheses = parsed.map((item, index) => {
        const root = item as Record<string, unknown>;
        const children = Array.isArray(root.children) ? root.children : [];
        // Normalise case-insensitively: models emit "Open"/"VALIDATED" etc.
        const status = normalizeHypothesisStatus(root.status);
        const priority = normalizePriorityValue(root.priority);
        return {
          id: `H${index + 1}`,
          text: typeof root.text === "string" ? root.text : "",
          status,
          ...(typeof root.evidence === "string"
            ? { evidence: root.evidence }
            : {}),
          priority,
          children: children.map((child, childIndex) => {
            const sub = child as Record<string, unknown>;
            const childStatus = normalizeHypothesisStatus(sub.status);
            const childPriority = normalizePriorityValue(sub.priority);
            return {
              id: `H${index + 1}.${childIndex + 1}`,
              text: typeof sub.text === "string" ? sub.text : "",
              status: childStatus,
              ...(typeof sub.evidence === "string"
                ? { evidence: sub.evidence }
                : {}),
              priority: childPriority,
            };
          }),
        };
      });

      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        hypothesisData: JSON.stringify(hypotheses),
      });

      return { success: true, hypotheses };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },
});

/**
 * Infer SCQA (Situation / Complication / Question / Answer) from a
 * plain-text problem description using the LLM.
 */
export const inferSCQA = action({
  args: {
    engagementId: v.id("engagements"),
    problemDescription: v.string(),
  },
  returns: v.object({
    success: v.boolean(),
    situation: v.optional(v.string()),
    complication: v.optional(v.string()),
    question: v.optional(v.string()),
    answer: v.optional(v.string()),
    error: v.optional(v.string()),
  }),
  handler: async (ctx, { engagementId, problemDescription }) => {
    // 1. Load engagement to get context
    const engagement = await ctx.runQuery(api.engagements.get, {
      id: engagementId,
    });
    if (!engagement) return { success: false, error: "Engagement not found" };
    const editorError = await requireEditor(ctx, engagementId);
    if (editorError) return { success: false, error: editorError };

    const sanitizedProblem = sanitizeForLLM(problemDescription);

    const prompt = `You are a senior McKinsey-style strategy consultant. A client has described a problem or idea in plain words below.

Your task is to apply the **SCQA framework** (Situation → Complication → Question → Answer) to structure this problem as a McKinsey consultant would.

**Company:** ${sanitizeForLLM(engagement.company)}
**Industry:** ${sanitizeForLLM(engagement.industry)}
${engagement.question ? `**Initial Question:** ${sanitizeForLLM(engagement.question)}` : ""}

**Client's Problem Description:**
"""
${sanitizedProblem}
"""

${formatProblemForPrompt(parseProblemData(engagement.problemData))}
If a confirmed clear problem is given above, build the SCQA from it (Situation and Complications carry over, Key Questions sharpen the Question) and do not contradict it.

Analyze this description and infer the four SCQA components:

1. **Situation** — The stable, desirable starting state. What is the current context? What is working well? What is the backdrop?
2. **Complication** — What changed? What is the disruption, problem, friction, or opportunity that destabilizes the Situation? Why can't we stay here?
3. **Question** — What is the specific strategic question we must answer? Frame it as a single, clear, actionable question.
4. **Answer (Hypothesis)** — What is our initial hypothesis / answer to the question? This should be a concise strategic direction we can test.

Be specific, grounded in the client's description, and write in clear business language.

${await evidenceContext(ctx, engagementId)}
${evidenceRules("inline in the relevant field")}

Respond ONLY with valid JSON in this exact format (no markdown, no explanation):
{
  "situation": "…",
  "complication": "…",
  "question": "…",
  "answer": "…"
}`;

    try {
      const aiConfig = await resolveAiConfig(ctx, engagement.userId);
      const rawResponse = await callLLMPrompt(aiConfig, prompt);
      const parsed = parseJsonResponse(rawResponse) as Record<string, string>;

      const situation = parsed.situation ?? "";
      const complication = parsed.complication ?? "";
      const question = parsed.question ?? "";
      const answer = parsed.answer ?? "";

      // Persist alongside engagement context
      const scopingData = JSON.stringify({
        problemDescription,
        situation,
        complication,
        question,
        answer,
      });

      await ctx.runMutation(api.engagements.saveStageData, {
        id: engagementId,
        scopingData,
      });

      // ── Gamification (#1): Award XP for first SCQA inference ──
      await ctx.runMutation(internal.gamification.internalAwardXP, {
        userId: engagement.userId,
        amount: 10,
        reason: "Inferred SCQA from problem description",
      });

      // ── Audit trail (#2) ──
      await ctx.runMutation(internal.audit.logAction, {
        userId: engagement.userId,
        engagementId,
        action: "scqa.inferred",
        details: JSON.stringify({ problemLength: problemDescription.length }),
      });

      return { success: true, situation, complication, question, answer };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMessage };
    }
  },
});
