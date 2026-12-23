import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.ts", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const { ANALYTICS_EVENTS, computeFunnel, validateAnalyticsEvent } =
    await vite.ssrLoadModule("/convex/analytics.ts");

  // All sprint-8 events are allowlisted.
  for (const event of [
    "signup_completed",
    "onboarding_completed",
    "engagement_created",
    "sample_viewed",
    "autopilot_started",
    "gate_confirmed",
    "research_run",
    "deck_exported",
    "checkout_started",
    "subscription_activated",
  ]) {
    assert.ok(ANALYTICS_EVENTS.includes(event), event);
  }

  // Unknown events are rejected, never stored.
  assert.throws(() => validateAnalyticsEvent("page_view"), /Unknown/);
  assert.throws(() => validateAnalyticsEvent(""), /Unknown/);
  assert.throws(() => validateAnalyticsEvent(null), /Unknown/);
  assert.throws(() => validateAnalyticsEvent(42), /Unknown/);

  // Props are allowlisted per event: content/PII cannot be smuggled in.
  const cleaned = validateAnalyticsEvent("deck_exported", {
    format: "pptx",
    company: "Acme Secret Ltd",
    email: "founder@example.com",
    question: "Should we enter Germany?",
  });
  assert.deepEqual(cleaned.props, { format: "pptx" });

  // Invalid enum values are dropped, valid ones kept.
  assert.deepEqual(
    validateAnalyticsEvent("gate_confirmed", { gate: "G9" }).props,
    {},
  );
  assert.deepEqual(
    validateAnalyticsEvent("gate_confirmed", { gate: "G3" }).props,
    { gate: "G3" },
  );

  // Numbers are clamped/rounded, booleans type-checked.
  assert.deepEqual(
    validateAnalyticsEvent("research_run", { added: 3.7, success: true })
      .props,
    { added: 4, success: true },
  );
  assert.deepEqual(
    validateAnalyticsEvent("research_run", { added: -5, success: "yes" })
      .props,
    { added: 0 },
  );
  assert.deepEqual(validateAnalyticsEvent("sample_viewed").props, {});

  // Funnel: unique users per step, conversion from previous and top,
  // window filtering, breakdowns.
  const now = 1_800_000_000_000;
  const day = 24 * 60 * 60 * 1000;
  const row = (userId, event, daysAgo, props) => ({
    userId,
    event,
    timestamp: now - daysAgo * day,
    props: props ? JSON.stringify(props) : undefined,
  });
  const rows = [
    row("u1", "signup_completed", 1),
    row("u2", "signup_completed", 1),
    row("u3", "signup_completed", 1),
    row("u4", "signup_completed", 1),
    row("u1", "onboarding_completed", 1),
    row("u2", "onboarding_completed", 1),
    row("u3", "onboarding_completed", 1),
    row("u1", "engagement_created", 1),
    row("u1", "engagement_created", 0), // same user twice: counts once
    row("u2", "engagement_created", 1),
    row("u1", "autopilot_started", 0),
    row("u1", "gate_confirmed", 0, { gate: "G1" }),
    row("u1", "gate_confirmed", 0, { gate: "G5" }),
    row("u1", "deck_exported", 0, { format: "pptx" }),
    row("u2", "deck_exported", 0, { format: "pdf" }),
    row("u1", "checkout_started", 0),
    row("u1", "subscription_activated", 0),
    row("u9", "signup_completed", 40), // outside 30-day window
    row("u9", "deck_exported", 40, { format: "pptx" }),
    row("u1", "not_a_real_event", 0), // ignored
  ];

  const funnel = computeFunnel(rows, now, 30);
  const byKey = Object.fromEntries(funnel.steps.map(s => [s.key, s]));
  assert.equal(byKey.signup_completed.users, 4);
  assert.equal(byKey.onboarding_completed.users, 3);
  assert.equal(byKey.onboarding_completed.conversionFromPrevious, 75);
  assert.equal(byKey.engagement_created.users, 2);
  assert.equal(byKey.engagement_created.events, 3);
  assert.equal(byKey.autopilot_started.users, 1);
  assert.equal(byKey.deck_exported.users, 2);
  assert.equal(byKey.deck_exported.conversionFromTop, 50);
  assert.equal(byKey.subscription_activated.users, 1);
  assert.equal(byKey.subscription_activated.conversionFromPrevious, 50);
  assert.deepEqual(funnel.gates, { G1: 1, G5: 1 });
  assert.deepEqual(funnel.exportFormats, { pptx: 1, pdf: 1 });
  assert.equal(funnel.eventCounts.checkout_started, 1);

  // 7-day window excludes older activity; empty funnel is all zeros.
  const week = computeFunnel(rows, now, 7);
  assert.equal(week.steps[0].users, 4);
  const empty = computeFunnel([], now, 7);
  assert.equal(empty.totalEvents, 0);
  assert.ok(empty.steps.every(s => s.users === 0));
  assert.equal(empty.steps[1].conversionFromPrevious, 0);

  console.log("analytics validation + funnel: ok");
} finally {
  await vite.close();
}
