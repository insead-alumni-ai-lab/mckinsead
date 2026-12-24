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
  const {
    parseActionPlan,
    parseActionPlanData,
    addCheckIn,
    latestCheckIn,
    nextMilestone,
    planProgress,
    fingerprintPlan,
    isPlanStale,
    renderPlanMarkdown,
    PLAN_LABELS,
  } = await vite.ssrLoadModule("/convex/actionPlan.ts");

  const plan = parseActionPlan({
    language: "fr",
    objective: "10 pilotes payants signés en 90 jours.",
    firstWeek: ["- Appeler 5 clients", "Préparer l'offre pilote"],
    initiatives: [
      {
        title: "Refonte onboarding",
        why: "Réduire le churn",
        impact: "low",
        effort: "high",
        milestones: [{ horizon: 30, text: "Maquette testée" }],
        kpi: { metric: "Activation J7" },
      },
      {
        title: "Pilotes payants",
        why: "Prouver la volonté de payer",
        impact: "high",
        effort: "low",
        citation: "[S1]",
        milestones: [
          { horizon: 90, text: "10 pilotes signés" },
          { horizon: 30, text: "3 pilotes signés", done: true },
          { horizon: 60, text: "7 pilotes signés" },
        ],
        kpi: { metric: "Pilotes signés", baseline: "0", target: "10" },
        dependencies: ["Offre pilote validée"],
        risks: ["Cycle de vente long"],
      },
      {
        title: "Citation inventée",
        impact: "medium",
        effort: "medium",
        citation: "[Étude interne]",
        status: "nonsense",
        milestones: [],
        kpi: {},
      },
      { title: "" },
    ],
  });

  assert.equal(plan.language, "fr");
  // Prioritised impact/effort: high-impact low-effort first.
  assert.equal(plan.initiatives[0].title, "Pilotes payants");
  assert.equal(plan.initiatives.length, 3);
  assert.equal(plan.initiatives[0].citation, "[S1]");
  // Fabricated citation dropped, invalid status normalised.
  const invented = plan.initiatives.find(i => i.title === "Citation inventée");
  assert.equal(invented.citation, undefined);
  assert.equal(invented.status, "not_started");
  // Owners/baselines/targets are placeholders, never invented.
  assert.equal(plan.initiatives[0].owner, "___");
  assert.equal(invented.kpi.baseline, "___");
  assert.equal(invented.kpi.target, "___");
  assert.equal(invented.kpi.cadence, "weekly");
  // Full 30/60/90 spine everywhere, ordered, placeholders filled.
  for (const initiative of plan.initiatives) {
    assert.deepEqual(
      initiative.milestones.map(m => m.horizon),
      [30, 60, 90],
    );
  }
  assert.equal(invented.milestones[0].text, "___");
  assert.deepEqual(plan.firstWeek, [
    "Appeler 5 clients",
    "Préparer l'offre pilote",
  ]);
  assert.ok(plan.initiatives.every(i => i.id));

  // Core validation.
  assert.throws(() => parseActionPlan({ objective: "x", firstWeek: ["a"], initiatives: [] }));
  assert.throws(() => parseActionPlan({ firstWeek: ["a"], initiatives: [{ title: "t" }] }));
  assert.throws(() => parseActionPlan(null));

  // Check-ins: append, newest first, validation, latest lookup.
  const id = plan.initiatives[0].id;
  let checkIns = addCheckIn([], { initiativeId: id, kpiValue: "2", note: "Bon départ" }, 1000);
  checkIns = addCheckIn(checkIns, { initiativeId: id, kpiValue: "3", note: "" }, 2000);
  checkIns = addCheckIn(checkIns, { initiativeId: "other", kpiValue: "", note: "Bloqué" }, 3000);
  assert.equal(checkIns.length, 3);
  assert.equal(latestCheckIn(checkIns, id).kpiValue, "3");
  assert.throws(() => addCheckIn([], { initiativeId: id, kpiValue: " ", note: "" }, 1));

  // Next milestone skips done milestones and done initiatives.
  const next = nextMilestone(plan);
  assert.equal(next.milestone.horizon, 30);
  assert.notEqual(next.initiative.title, "Pilotes payants"); // its 30d is done

  // Progress counts.
  const progress = planProgress(plan);
  assert.equal(progress.initiativesTotal, 3);
  assert.equal(progress.milestonesTotal, 9);
  assert.equal(progress.milestonesDone, 1);

  // Persistence round-trip + stale fingerprint.
  const basedOn = fingerprintPlan({ synthesisData: "rec v1", memoData: "m" });
  const data = parseActionPlanData(
    JSON.stringify({ plan, generatedAt: 42, basedOn, checkIns }),
  );
  assert.equal(data.generatedAt, 42);
  assert.equal(data.checkIns.length, 3);
  assert.equal(data.plan.initiatives[0].title, "Pilotes payants");
  assert.equal(isPlanStale(data, basedOn), false);
  assert.equal(
    isPlanStale(data, fingerprintPlan({ synthesisData: "rec v2", memoData: "m" })),
    true,
  );
  assert.equal(parseActionPlanData("not json"), null);
  assert.equal(parseActionPlanData(null), null);

  // Markdown export: FR labels, placeholders, check-in history.
  const md = renderPlanMarkdown(data, "Acme");
  assert.ok(md.includes("# Plan d'action 90 jours + KPI — Acme"));
  assert.ok(md.includes("- [x] Jalon 30 jours: 3 pilotes signés"));
  assert.ok(md.includes("Responsable: ___"));
  assert.ok(md.includes("Historique des points"));
  assert.ok(PLAN_LABELS.en.title.includes("90-day"));

  console.log("action-plan.test.mjs: all assertions passed");
} finally {
  await vite.close();
}
