import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.ts", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const { checkInDue, decisionReasons, lastActivityAt, byRecentActivity } =
    await vite.ssrLoadModule("/src/lib/cockpit.ts");
  const { parseActionPlanData } = await vite.ssrLoadModule(
    "/convex/actionPlan.ts",
  );

  const DAY = 24 * 60 * 60 * 1000;
  const now = 100 * DAY;
  const planData = (checkIns, generatedAt = now - 20 * DAY) =>
    parseActionPlanData(
      JSON.stringify({
        generatedAt,
        basedOn: "x",
        checkIns,
        plan: {
          language: "en",
          objective: "Grow",
          firstWeek: ["Call pilots"],
          initiatives: [
            {
              id: "i1",
              title: "Pilots",
              why: "proof",
              impact: "high",
              effort: "low",
              owner: "___",
              status: "in_progress",
              milestones: [{ horizon: 30, text: "5 pilots", done: false }],
              kpi: { metric: "pilots", baseline: "___", target: "___", cadence: "weekly" },
              dependencies: [],
              risks: [],
            },
            {
              id: "i2",
              title: "Done thing",
              why: "x",
              impact: "low",
              effort: "low",
              owner: "___",
              status: "done",
              milestones: [],
              kpi: { metric: "x", baseline: "___", target: "___", cadence: "weekly" },
              dependencies: [],
              risks: [],
            },
          ],
        },
      }),
    );

  // No check-in 20 days after generation: due, oldest 20d, done initiative ignored.
  let due = checkInDue(planData([]), now);
  assert.equal(due.dueCount, 1);
  assert.equal(due.oldestDays, 20);
  assert.equal(due.nextDueAt, null);

  // Checked in 2 days ago: not due, next due in 5 days.
  due = checkInDue(
    planData([{ id: "c1", initiativeId: "i1", at: now - 2 * DAY, kpiValue: "3", note: "" }]),
    now,
  );
  assert.equal(due.dueCount, 0);
  assert.equal(due.nextDueAt, now + 5 * DAY);

  const base = {
    _id: "e1",
    company: "Acme",
    stage: "scoping",
    progress: 10,
    _creationTime: now - 30 * DAY,
  };
  // Checkpoint pending only when stage data exists and gate unapproved.
  assert.deepEqual(decisionReasons(base), []);
  assert.deepEqual(
    decisionReasons({ ...base, scopingData: "{}" }),
    ["checkpoint"],
  );
  assert.deepEqual(
    decisionReasons({ ...base, scopingData: "{}", gatesApproved: '["G1"]' }),
    [],
  );
  assert.deepEqual(
    decisionReasons({ ...base, scopingData: "{}", archived: true }),
    [],
  );

  // Partner review verdicts surface as decisions.
  const review = verdict =>
    JSON.stringify({
      generatedAt: now - DAY,
      basedOn: "x",
      review: {
        language: "en",
        verdict,
        rationale: "because",
        fragileAssumptions: [{ assumption: "a", whyFragile: "w", impact: "high" }],
        blindSpots: [],
        boardQuestions: [{ question: "q?", suggestedAnswer: "a" }],
        evidenceGaps: [],
        killCriteria: [],
        fixes: [{ id: "f1", text: "fix", target: "slides", status: "open" }],
      },
    });
  assert.deepEqual(decisionReasons({ ...base, reviewData: review("not_ready") }), [
    "review_not_ready",
  ]);
  assert.deepEqual(
    decisionReasons({ ...base, reviewData: review("ready_with_fixes") }),
    ["review_fixes"],
  );
  assert.deepEqual(decisionReasons({ ...base, reviewData: review("ready") }), []);

  // Recent activity follows check-ins, not creation.
  const older = { ...base, _id: "old", _creationTime: now - 5 * DAY };
  const active = {
    ...base,
    _id: "active",
    _creationTime: now - 60 * DAY,
    planData: JSON.stringify({
      generatedAt: now - 20 * DAY,
      basedOn: "x",
      checkIns: [
        { id: "c", initiativeId: "i1", at: now - DAY, kpiValue: "1", note: "" },
      ],
      plan: planData([]).plan,
    }),
  };
  assert.equal(lastActivityAt(active), now - DAY);
  assert.deepEqual(
    byRecentActivity([older, active]).map(e => e._id),
    ["active", "old"],
  );

  // Toasts wired, no silent console.error in key action files.
  for (const file of [
    "src/pages/DashboardPage.tsx",
    "src/components/engagement/ActionPlanPanel.tsx",
    "src/components/engagement/MemoPanel.tsx",
    "src/components/engagement/PartnerReviewPanel.tsx",
    "src/components/engagement/SharePanel.tsx",
    "src/components/engagement/ExportPanel.tsx",
    "src/components/engagement/SourcesPanel.tsx",
    "src/pages/SettingsPage.tsx",
  ]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.ok(src.includes("notify."), `${file} uses toasts`);
    assert.ok(!src.includes("console.error"), `${file} has no console.error`);
  }
  const dash = readFileSync(
    new URL("../src/pages/DashboardPage.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(dash.includes("dashboard.cockpitTitle"), "cockpit section");
  assert.ok(dash.includes("dashboard.moreInsights"), "collapsed insights");
  assert.ok(
    dash.indexOf("dashboard.cockpitTitle") <
      dash.indexOf("dashboard.yourEngagements"),
    "cockpit above engagements",
  );

  console.log("cockpit tests passed");
} finally {
  await vite.close();
}
