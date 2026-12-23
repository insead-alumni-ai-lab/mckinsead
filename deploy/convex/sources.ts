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
import { v } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import { requireEngagementAccess } from "./access";
import {
  MAX_SOURCE_CHARS,
  MAX_SOURCES_PER_ENGAGEMENT,
  webResearchStatus,
} from "./evidence";

const sourceMeta = v.object({
  _id: v.id("engagementSources"),
  name: v.string(),
  kind: v.union(v.literal("upload"), v.literal("paste")),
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
