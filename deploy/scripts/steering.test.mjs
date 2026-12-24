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
  const { parseActionPlan, addCheckIn } =
    await vite.ssrLoadModule("/convex/actionPlan.ts");
  const {
    parseSteeringData,
    emptySteeringData,
    addDecision,
    openDecisions,
    nextCommitteeAt,
    isCommitteeOverdue,
    recordCommittee,
    buildPreRead,
    defaultAgenda,
    renderSteeringMarkdown,
    STEERING_LABELS,
    WEEK_MS,
  } = await vite.ssrLoadModule("/convex/steering.ts");
  const { committeeInfo, decisionReasons } =
    await vite.ssrLoadModule("/src/lib/cockpit.ts");

  const DAY = 24 * 60 * 60 * 1000;
  const plan = parseActionPlan({
    language: "fr",
    objective: "10 pilotes payants en 90 jours.",
    firstWeek: ["Appeler 5 clients"],
    initiatives: [
      {
        id: "pilotes",
        title: "Pilotes payants",
        impact: "high",
        effort: "low",
        status: "in_progress",
        owner: "Lu",
        milestones: [
          { horizon: 30, text: "3 pilotes", done: true },
          { horizon: 60, text: "7 pilotes" },
          { horizon: 90, text: "10 pilotes" },
        ],
        kpi: { metric: "Pilotes signés", baseline: "0", target: "10" },
      },
      {
        id: "onboarding",
        title: "Refonte onboarding",
        impact: "medium",
        effort: "medium",
        status: "blocked",
        milestones: [{ horizon: 30, text: "Maquette" }],
        kpi: { metric: "Activation J7" },
        risks: ["Pas de designer"],
        dependencies: ["Recrutement"],
      },
    ],
  });
  let checkIns = addCheckIn(
    [],
    { initiativeId: "pilotes", kpiValue: "2", note: "Bon départ" },
    10 * DAY,
  );
  checkIns = addCheckIn(
    checkIns,
    { initiativeId: "pilotes", kpiValue: "4", note: "" },
    17 * DAY,
  );
  const planData = { plan, generatedAt: 3 * DAY, basedOn: "x", checkIns };

  // Decision log: placeholder owner/date, status normalisation.
  let steering = emptySteeringData("fr");
  steering = {
    ...steering,
    decisions: addDecision([], "Valider le pricing pilote", 5 * DAY),
  };
  assert.equal(steering.decisions[0].owner, "___");
  assert.equal(steering.decisions[0].date, "___");
  assert.equal(openDecisions(steering).length, 1);
  assert.throws(() => addDecision([], "  ", 1));

  // Persistence round-trip + sanitisation.
  const roundTrip = parseSteeringData(
    JSON.stringify({
      ...steering,
      nextCommitteeAt: 20 * DAY,
      decisions: [
        ...steering.decisions,
        { text: "Date invalide", date: "demain", status: "nonsense" },
        { text: "" },
      ],
      history: [{ at: 13 * DAY, preRead: "# pack", agenda: ["A"], decisions: [] }],
    }),
  );
  assert.equal(roundTrip.decisions.length, 2);
  assert.equal(roundTrip.decisions[1].date, "___");
  assert.equal(roundTrip.decisions[1].status, "open");
  assert.equal(parseSteeringData("not json"), null);
  assert.equal(parseSteeringData(null), null);

  // Next committee: scheduled wins, else last + 1 week, else null.
  assert.equal(nextCommitteeAt(roundTrip), 20 * DAY);
  assert.equal(
    nextCommitteeAt({ ...roundTrip, nextCommitteeAt: undefined }),
    13 * DAY + WEEK_MS,
  );
  assert.equal(nextCommitteeAt(emptySteeringData("en")), null);
  assert.equal(isCommitteeOverdue(roundTrip, 21 * DAY), true);
  assert.equal(isCommitteeOverdue(roundTrip, 19 * DAY), false);

  // Pre-read is deterministic from data: progress since last committee
  // (day 13) only counts the day-17 check-in; KPI latest is real.
  const preRead = buildPreRead({
    planData,
    steering: roundTrip,
    review: {
      evidenceGaps: ["Preuve de volonté de payer"],
      fixes: [
        { id: "f1", text: "Chiffrer le CAC", status: "open" },
        { id: "f2", text: "Déjà fait", status: "applied" },
      ],
    },
    memo: { decisionNeeded: "Go / no-go pilotes" },
  });
  assert.equal(preRead.progressSince.length, 1);
  assert.equal(preRead.progressSince[0].value, "4");
  assert.equal(preRead.milestonesDone, 1);
  assert.equal(preRead.kpiRows[0].latest, "4");
  assert.equal(preRead.kpiRows[1].latest, "___"); // never invented
  assert.equal(preRead.blocked.length, 1);
  assert.equal(preRead.blocked[0].title, "Refonte onboarding");
  assert.ok(preRead.decisionsNeeded.includes("Valider le pricing pilote"));
  assert.ok(preRead.decisionsNeeded.includes("Go / no-go pilotes"));
  assert.ok(preRead.decisionsNeeded.includes("Preuve de volonté de payer"));
  assert.ok(preRead.decisionsNeeded.includes("Chiffrer le CAC"));
  assert.ok(!preRead.decisionsNeeded.includes("Déjà fait"));

  // Agenda adapts to blocked + decisions.
  const agenda = defaultAgenda(preRead, "fr");
  assert.ok(agenda.some(item => item.includes("bloqués")));
  assert.ok(agenda.some(item => item.includes("Décisions")));

  // Markdown pack: FR labels, KPI table, agenda, decision log.
  const md = renderSteeringMarkdown({
    preRead,
    steering: { ...roundTrip, summary: "Résumé du comité." },
    company: "Acme",
  });
  assert.ok(md.includes("# Pré-read du comité de pilotage — Acme"));
  assert.ok(md.includes("## Synthèse\nRésumé du comité."));
  assert.ok(md.includes("| Pilotes payants | Pilotes signés | 0 | 4 ("));
  assert.ok(md.includes("## Journal de décisions"));
  assert.ok(md.includes("| Valider le pricing pilote | ___ | ___ | Ouverte |"));
  assert.ok(STEERING_LABELS.en.title.includes("steering"));

  // Recording a committee snapshots and schedules +1 week.
  const recorded = recordCommittee(roundTrip, md, 20 * DAY);
  assert.equal(recorded.history.length, 2);
  assert.equal(recorded.history[0].at, 20 * DAY);
  assert.equal(recorded.history[0].preRead, md);
  assert.equal(recorded.nextCommitteeAt, 20 * DAY + WEEK_MS);

  // Dashboard surfacing helpers.
  const eng = {
    _id: "e1",
    company: "Acme",
    stage: "export",
    progress: 100,
    _creationTime: 0,
    planData: JSON.stringify(planData),
    committeeData: JSON.stringify(roundTrip),
  };
  const info = committeeInfo(eng, 21 * DAY);
  assert.equal(info.overdue, true);
  assert.equal(info.openCount, 2);
  assert.ok(decisionReasons(eng).includes("blocked"));

  console.log("steering.test.mjs: all assertions passed");
} finally {
  await vite.close();
}
