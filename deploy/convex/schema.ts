import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  ...authTables,

  // Subscription & billing
  subscriptions: defineTable({
    userId: v.id("users"),
    plan: v.union(
      v.literal("free"),
      v.literal("starter"),
      v.literal("premium"),
    ),
    mode: v.union(v.literal("byok"), v.literal("cloud")),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    status: v.union(
      v.literal("active"),
      v.literal("past_due"),
      v.literal("canceled"),
      v.literal("trialing"),
      // Stripe checkout started but first payment not completed.
      v.literal("incomplete"),
    ),
    sessionsUsed: v.number(),
    sessionsLimit: v.number(),
    currentPeriodStart: v.optional(v.number()),
    currentPeriodEnd: v.optional(v.number()),
  })
    .index("by_userId", ["userId"])
    .index("by_stripeCustomerId", ["stripeCustomerId"])
    .index("by_stripeSubscriptionId", ["stripeSubscriptionId"]),

  // User onboarding state
  userProfiles: defineTable({
    userId: v.id("users"),
    onboardingComplete: v.boolean(),
    // "byok" = user supplies their own provider key (stored server-side in userAiConfig); "cloud" = platform keys
    aiMode: v.optional(v.union(v.literal("byok"), v.literal("cloud"))),
  }).index("by_userId", ["userId"]),

  // Platform-wide managed AI config (set by admins for Cloud users)
  platformAiConfig: defineTable({
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
    apiKey: v.string(),
    model: v.optional(v.string()),
    baseUrl: v.optional(v.string()),
  }).index("by_provider", ["provider"]),

  // Per-user AI provider config (BYOK keys, models, base URLs)
  userAiConfig: defineTable({
    userId: v.id("users"),
    provider: v.union(v.literal("anthropic"), v.literal("openai")),
    apiKey: v.string(),
    model: v.optional(v.string()),
    baseUrl: v.optional(v.string()),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_provider", ["userId", "provider"]),

  // Strategy engagements
  engagements: defineTable({
    userId: v.id("users"),
    company: v.string(),
    industry: v.string(),
    question: v.optional(v.string()),
    geographies: v.optional(v.string()),
    competitors: v.optional(v.string()),
    stage: v.string(),
    progress: v.number(),
    template: v.optional(v.string()),
    // Persisted stage data (JSON-stringified)
    scopingData: v.optional(v.string()), // SCQA framework
    hypothesisData: v.optional(v.string()), // Hypothesis tree
    analysisData: v.optional(v.string()), // Hypothesis test analysis
    analysisInputs: v.optional(v.string()), // User-provided evidence for analysis gaps
    synthesisData: v.optional(v.string()), // Pyramid principle
    communicationData: v.optional(v.string()), // Slide structure
    gatesApproved: v.optional(v.string()), // JSON array of approved gates
    archived: v.optional(v.boolean()), // Soft-archive flag
    autopilotData: v.optional(v.string()), // JSON autopilot run state (sprint 3)
    problemData: v.optional(v.string()), // JSON clear-problem reformulation (sprint 10)
    interviewData: v.optional(v.string()), // JSON guided interview Q&A (sprint 11)
    memoData: v.optional(v.string()), // JSON one-page decision memo (sprint 12)
    reviewData: v.optional(v.string()), // JSON partner review / red team (sprint 14)
    planData: v.optional(v.string()), // JSON 90-day action plan + KPI check-ins (sprint 15)
    committeeData: v.optional(v.string()), // JSON steering committee pack (sprint 20)
  }).index("by_userId", ["userId"]),

  // AI-generated framework data per engagement
  frameworkData: defineTable({
    engagementId: v.id("engagements"),
    framework: v.string(), // swot | pestel | porter5 | bcg | ansoff | sipoc | value_chain | root_cause
    data: v.string(), // JSON-stringified framework output
    status: v.union(
      v.literal("empty"),
      v.literal("generating"),
      v.literal("done"),
      v.literal("error"),
    ),
    error: v.optional(v.string()),
    generatedAt: v.optional(v.number()),
  })
    .index("by_engagementId", ["engagementId"])
    .index("by_engagementId_framework", ["engagementId", "framework"]),

  // Chat messages for engagement conversations
  // ─── Audit Trail ────────────────────────────────────────
  auditLog: defineTable({
    userId: v.id("users"),
    engagementId: v.optional(v.id("engagements")),
    action: v.string(), // e.g. "engagement.created", "framework.generated", "stage.changed"
    details: v.optional(v.string()), // JSON blob with additional context
    timestamp: v.number(),
  })
    .index("by_engagementId", ["engagementId"])
    .index("by_userId", ["userId"]),

  // ─── Engagement Versions (snapshots) ───────────────────
  engagementVersions: defineTable({
    engagementId: v.id("engagements"),
    userId: v.id("users"),
    version: v.number(),
    label: v.optional(v.string()), // User-defined label like "Pre-meeting draft"
    snapshot: v.string(), // JSON blob of full engagement state
    createdAt: v.number(),
  }).index("by_engagementId", ["engagementId"]),

  // ─── Prompt Library ─────────────────────────────────────
  promptLibrary: defineTable({
    userId: v.id("users"),
    title: v.string(),
    prompt: v.string(),
    category: v.string(), // "analysis", "framework", "general", "custom"
    isDefault: v.optional(v.boolean()), // System prompts vs user-created
  }).index("by_userId", ["userId"]),

  // ─── Shares (Team Collaboration) ─────────────────────────
  shares: defineTable({
    engagementId: v.id("engagements"),
    ownerId: v.id("users"),
    sharedWithEmail: v.optional(v.string()),
    role: v.union(
      v.literal("viewer"),
      v.literal("editor"),
      v.literal("commenter"),
    ),
    token: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
    // Invite email delivery (sprint 22); absent = never attempted.
    inviteEmailStatus: v.optional(
      v.union(
        v.literal("sent"),
        v.literal("failed"),
        v.literal("not_configured"),
      ),
    ),
    inviteEmailAt: v.optional(v.number()),
  })
    .index("by_engagementId", ["engagementId"])
    .index("by_sharedWithEmail", ["sharedWithEmail"])
    .index("by_token", ["token"]),

  // ─── Gamification ──────────────────────────────────────────
  gamification: defineTable({
    userId: v.id("users"),
    xp: v.number(),
    badges: v.optional(v.string()), // JSON array of badge IDs
    streak: v.number(),
    lastAction: v.optional(v.string()),
    lastActionAt: v.optional(v.number()),
  }).index("by_userId", ["userId"]),

  // ─── User Preferences (persisted settings) ─────────────────
  userPreferences: defineTable({
    userId: v.id("users"),
    key: v.string(), // e.g. "brand_name", "lang", "notif_email"
    value: v.string(), // JSON-stringified value
  })
    .index("by_userId", ["userId"])
    .index("by_userId_key", ["userId", "key"]),

  // User-supplied evidence attached to an engagement (sprint 4).
  // Extracted text stored directly, capped in sources.ts.
  engagementSources: defineTable({
    engagementId: v.id("engagements"),
    name: v.string(),
    kind: v.union(v.literal("upload"), v.literal("paste"), v.literal("web")),
    text: v.string(),
    charCount: v.number(),
    truncated: v.boolean(),
    createdBy: v.id("users"),
    createdAt: v.number(),
  }).index("by_engagementId", ["engagementId"]),

  // Product analytics (sprint 8): allowlisted funnel events only.
  // No engagement content, no PII beyond userId. See analytics.ts.
  analyticsEvents: defineTable({
    userId: v.id("users"),
    event: v.string(),
    engagementId: v.optional(v.id("engagements")),
    props: v.optional(v.string()), // JSON, allowlisted keys only
    timestamp: v.number(),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_userId", ["userId"])
    .index("by_event_timestamp", ["event", "timestamp"]),

  // Reminder dedupe (sprint 22): max one reminder email per
  // engagement per UTC day. No content stored.
  emailReminders: defineTable({
    engagementId: v.id("engagements"),
    userId: v.id("users"),
    day: v.string(), // YYYY-MM-DD (UTC)
    sentAt: v.number(),
  })
    .index("by_engagementId_day", ["engagementId", "day"])
    .index("by_userId", ["userId"]),

  chatMessages: defineTable({
    engagementId: v.id("engagements"),
    role: v.union(
      v.literal("user"),
      v.literal("assistant"),
      v.literal("system"),
    ),
    content: v.string(),
    stage: v.optional(v.string()),
    timestamp: v.number(),
  }).index("by_engagementId", ["engagementId"]),
});

export default schema;
