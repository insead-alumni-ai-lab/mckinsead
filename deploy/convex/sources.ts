/**
 * Engagement sources (sprint 4) — user-supplied evidence attached
 * to an engagement: uploaded text files (.txt/.md/.csv/.json,
 * read client-side) or pasted text. Extracted text is stored
 * directly (capped) and injected into generation prompts with
 * [S#] labels via evidence.ts. No PDF parsing dependency exists
 * in the app, so PDFs are not accepted yet — paste the text.
 *
 * Access follows sprint 1: owner or active share; adding/removing
 * requires owner or editor.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { requireEngagementAccess } from "./access";
import {
  getWebResearchProvider,
  MAX_SOURCE_CHARS,
  MAX_SOURCES_PER_ENGAGEMENT,
  webResearchStatus,
} from "./evidence";

const sourceMeta = v.object({
  _id: v.id("engagementSources"),
  name: v.string(),
  kind: v.union(v.literal("upload"), v.literal("paste"), v.literal("web")),
  charCount: v.number(),
  truncated: v.boolean(),
  createdAt: v.number(),
});

/** List source metadata (not full text) for anyone with access. */
export const list = query({
  args: { engagementId: v.id("engagements") },
  returns: v.array(sourceMeta),
  handler: async (ctx, { engagementId }) => {
    await requireEngagementAccess(ctx, engagementId, [
      "owner",
      "viewer",
      "editor",
      "commenter",
    ]);
    const rows = await ctx.db
      .query("engagementSources")
      .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
      .collect();
    return rows
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(row => ({
        _id: row._id,
        name: row.name,
        kind: row.kind,
        charCount: row.charCount,
        truncated: row.truncated,
        createdAt: row.createdAt,
      }));
  },
});

/** Attach a source (owner/editor). Text is capped server-side. */
export const add = mutation({
  args: {
    engagementId: v.id("engagements"),
    name: v.string(),
    kind: v.union(v.literal("upload"), v.literal("paste")),
    text: v.string(),
  },
  returns: v.object({
    sourceId: v.id("engagementSources"),
    truncated: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const access = await requireEngagementAccess(ctx, args.engagementId, [
      "owner",
      "editor",
    ]);
    const name = args.name.trim().slice(0, 200) || "Untitled source";
    const text = args.text.trim();
    if (!text) throw new Error("Source text is empty.");
    const existing = await ctx.db
      .query("engagementSources")
      .withIndex("by_engagementId", q =>
        q.eq("engagementId", args.engagementId),
      )
      .collect();
    if (existing.length >= MAX_SOURCES_PER_ENGAGEMENT) {
      throw new Error(
        `This engagement already has ${MAX_SOURCES_PER_ENGAGEMENT} sources. Remove one before adding another.`,
      );
    }
    const truncated = text.length > MAX_SOURCE_CHARS;
    const sourceId = await ctx.db.insert("engagementSources", {
      engagementId: args.engagementId,
      name,
      kind: args.kind,
      text: truncated ? text.slice(0, MAX_SOURCE_CHARS) : text,
      charCount: Math.min(text.length, MAX_SOURCE_CHARS),
      truncated,
      createdBy: access.userId,
      createdAt: Date.now(),
    });
    return { sourceId, truncated };
  },
});

/** Remove a source (owner/editor). */
export const remove = mutation({
  args: { sourceId: v.id("engagementSources") },
  returns: v.null(),
  handler: async (ctx, { sourceId }) => {
    const row = await ctx.db.get(sourceId);
    if (!row) return null;
    await requireEngagementAccess(ctx, row.engagementId, ["owner", "editor"]);
    await ctx.db.delete(sourceId);
    return null;
  },
});

/**
 * Full source text for prompt building. Internal only: actions
 * have already verified ownership before calling this.
 */
export const listForPrompt = internalQuery({
  args: { engagementId: v.id("engagements") },
  returns: v.array(v.object({ name: v.string(), text: v.string() })),
  handler: async (ctx, { engagementId }) => {
    const rows = await ctx.db
      .query("engagementSources")
      .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
      .collect();
    return rows
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(row => ({ name: row.name, text: row.text }));
  },
});

/** Truthful web-research status for the UI (see evidence.ts). */
export const researchStatus = query({
  args: {},
  returns: v.object({
    configured: v.boolean(),
    provider: v.union(v.string(), v.null()),
    message: v.string(),
  }),
  handler: async () => webResearchStatus(),
});

/**
 * Store web-research results as sources (kind "web"), skipping
 * URLs already attached and respecting the per-engagement cap.
 * Internal: runWebResearch has authenticated the caller, and
 * access (owner/editor) is re-checked here.
 */
export const addWebSources = internalMutation({
  args: {
    engagementId: v.id("engagements"),
    sources: v.array(v.object({ name: v.string(), text: v.string() })),
  },
  returns: v.object({ added: v.number(), skipped: v.number() }),
  handler: async (ctx, { engagementId, sources }) => {
    const access = await requireEngagementAccess(ctx, engagementId, [
      "owner",
      "editor",
    ]);
    const existing = await ctx.db
      .query("engagementSources")
      .withIndex("by_engagementId", q => q.eq("engagementId", engagementId))
      .collect();
    const existingNames = new Set(existing.map(row => row.name));
    let added = 0;
    let skipped = 0;
    for (const source of sources) {
      if (
        existing.length + added >= MAX_SOURCES_PER_ENGAGEMENT ||
        existingNames.has(source.name)
      ) {
        skipped += 1;
        continue;
      }
      const text = source.text.trim().slice(0, MAX_SOURCE_CHARS);
      if (!text) {
        skipped += 1;
        continue;
      }
      await ctx.db.insert("engagementSources", {
        engagementId,
        name: source.name.slice(0, 200),
        kind: "web",
        text,
        charCount: text.length,
        truncated: source.text.trim().length > MAX_SOURCE_CHARS,
        createdBy: access.userId,
        createdAt: Date.now(),
      });
      existingNames.add(source.name);
      added += 1;
    }
    return { added, skipped };
  },
});

/**
 * Run live web research (Tavily) for an engagement and attach
 * the results as citable sources. Triggered from the Sources
 * panel, or by autopilot when the user opts in to "research the
 * web first" (sprint 9, default on only when Tavily is
 * configured) — search credits are only spent with consent.
 * Failures return success:false and leave generation untouched.
 */
export const runWebResearch = action({
  args: {
    engagementId: v.id("engagements"),
    query: v.optional(v.string()),
  },
  returns: v.object({
    success: v.boolean(),
    added: v.number(),
    skipped: v.number(),
    message: v.string(),
  }),
  handler: async (
    ctx,
    { engagementId, query },
  ): Promise<{
    success: boolean;
    added: number;
    skipped: number;
    message: string;
  }> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return {
        success: false,
        added: 0,
        skipped: 0,
        message: "Not authenticated.",
      };
    }
    const provider = getWebResearchProvider();
    if (!provider) {
      return {
        success: false,
        added: 0,
        skipped: 0,
        message:
          "Web research is not configured. Set TAVILY_API_KEY in the Convex deployment environment to enable it.",
      };
    }
    const engagement: {
      company: string;
      industry: string;
      question?: string;
    } | null = await ctx.runQuery(api.engagements.get, {
      id: engagementId,
    });
    if (!engagement) {
      return {
        success: false,
        added: 0,
        skipped: 0,
        message: "Engagement not found or not accessible.",
      };
    }
    const searchQuery: string = (
      query?.trim() ||
      [engagement.question, engagement.industry, engagement.company]
        .filter(Boolean)
        .join(" — ")
    ).slice(0, 400);
    if (!searchQuery) {
      return {
        success: false,
        added: 0,
        skipped: 0,
        message: "Add a strategic question or a research query first.",
      };
    }
    try {
      const results = await provider.search(searchQuery);
      if (results.length === 0) {
        return {
          success: true,
          added: 0,
          skipped: 0,
          message: `No web results for “${searchQuery}”.`,
        };
      }
      const { added, skipped }: { added: number; skipped: number } =
        await ctx.runMutation(internal.sources.addWebSources, {
          engagementId,
          sources: results,
        });
      const researcherId = await getAuthUserId(ctx);
      if (researcherId) {
        await ctx.runMutation(internal.analytics.record, {
          userId: researcherId,
          event: "research_run",
          engagementId,
          props: { added, success: true },
        });
      }
      return {
        success: true,
        added,
        skipped,
        message:
          added > 0
            ? `Attached ${added} web source${added === 1 ? "" : "s"} from ${provider.name}. Re-run generation to cite them.`
            : "Web results were already attached or the source limit is reached.",
      };
    } catch (err) {
      const researcherId = await getAuthUserId(ctx);
      if (researcherId) {
        await ctx.runMutation(internal.analytics.record, {
          userId: researcherId,
          event: "research_run",
          engagementId,
          props: { added: 0, success: false },
        });
      }
      return {
        success: false,
        added: 0,
        skipped: 0,
        message:
          err instanceof Error
            ? `Web research failed: ${err.message}`
            : "Web research failed.",
      };
    }
  },
});
