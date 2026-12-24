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
  const {
    emailConfig,
    engagementLink,
    inviteEmail,
    reminderDue,
    reminderDay,
    reminderEmail,
    shouldSendReminder,
  } = await vite.ssrLoadModule("/convex/email.ts");
  const { parseActionPlanData } = await vite.ssrLoadModule(
    "/convex/actionPlan.ts",
  );
  const { parseSteeringData } = await vite.ssrLoadModule("/convex/steering.ts");

  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 11, 24, 7, 0, 0);

  // Status: honest not-configured, key never exposed.
  assert.equal(emailConfig({}).configured, false);
  assert.equal(emailConfig({ RESEND_API_KEY: "k" }).configured, false);
  assert.equal(emailConfig({ EMAIL_FROM: "a@b.c" }).configured, false);
  const cfg = emailConfig({
    RESEND_API_KEY: "secret-value",
    EMAIL_FROM: "mckinsead <hello@example.com>",
    SITE_URL: "https://app.example.com/",
  });
  assert.equal(cfg.configured, true);
  assert.equal(cfg.siteUrl, "https://app.example.com");
  assert.ok(!JSON.stringify(cfg).includes("secret-value"));
  assert.equal(
    engagementLink(cfg.siteUrl, "eng1"),
    "https://app.example.com/engagement/eng1",
  );

  // Invite templates FR/EN, discreet, escaped.
  const fr = inviteEmail({
    language: "fr",
    company: "Acme <script>",
    role: "editor",
    inviterEmail: "lu@example.com",
    link: "https://app.example.com/engagement/eng1",
  });
  assert.match(fr.subject, /Invitation mckinsead/);
  assert.match(fr.text, /éditeur/);
  assert.ok(!fr.html.includes("<script>"));
  const en = inviteEmail({
    language: "en",
    company: "Acme",
    role: "viewer",
    link: "https://app.example.com/engagement/eng1",
  });
  assert.match(en.text, /as viewer/);

  // Due logic: plan generated 8 days ago, no check-ins -> due.
  const planData = parseActionPlanData(
    JSON.stringify({
      plan: {
        language: "fr",
        objective: "Objectif",
        firstWeek: ["Appeler 5 clients"],
        initiatives: [
          {
            id: "i1",
            title: "Pilotes",
            why: "x",
            impact: "high",
            effort: "low",
            owner: "___",
            status: "in_progress",
            milestones: [],
            kpi: { metric: "Pilotes", baseline: "___", target: "10", cadence: "weekly" },
            dependencies: [],
            risks: [],
          },
          {
            id: "i2",
            title: "Done one",
            why: "x",
            impact: "low",
            effort: "low",
            owner: "___",
            status: "done",
            milestones: [],
            kpi: { metric: "M", baseline: "___", target: "1", cadence: "weekly" },
            dependencies: [],
            risks: [],
          },
        ],
      },
      generatedAt: now - 8 * DAY,
      basedOn: "x",
      checkIns: [],
    }),
  );
  const committee = parseSteeringData(
    JSON.stringify({ nextCommitteeAt: now - DAY, decisions: [], history: [] }),
  );
  const due = reminderDue({ planData, committeeData: committee, now });
  assert.equal(due.kpiDueCount, 1);
  assert.equal(due.committeeOverdue, true);
  assert.equal(due.due, true);
  const notDue = reminderDue({
    planData: parseActionPlanData(
      JSON.stringify({
        ...JSON.parse(JSON.stringify(planData)),
        generatedAt: now - DAY,
      }),
    ),
    committeeData: null,
    now,
  });
  assert.equal(notDue.due, false);

  // Dedupe + opt-out.
  assert.equal(reminderDay(now), "2026-12-24");
  assert.equal(
    shouldSendReminder({ due: true, optedOut: false, lastReminderDay: null, now }),
    true,
  );
  assert.equal(
    shouldSendReminder({
      due: true,
      optedOut: false,
      lastReminderDay: "2026-12-24",
      now,
    }),
    false,
  );
  assert.equal(
    shouldSendReminder({ due: true, optedOut: true, lastReminderDay: null, now }),
    false,
  );
  assert.equal(
    shouldSendReminder({ due: false, optedOut: false, lastReminderDay: null, now }),
    false,
  );

  // Reminder template counts only.
  const reminder = reminderEmail({
    language: "fr",
    company: "Acme",
    kpiDueCount: 2,
    committeeOverdue: true,
    link: "https://app.example.com/engagement/eng1",
  });
  assert.match(reminder.text, /2 point\(s\) KPI/);
  assert.match(reminder.text, /Comité de pilotage en retard/);
  assert.match(reminder.text, /désactiver ces rappels/);

  // Wiring: cron daily, Resend endpoint, no key logging.
  const crons = readFileSync(new URL("../convex/crons.ts", import.meta.url), "utf8");
  assert.match(crons, /crons\.daily/);
  assert.match(crons, /sendDueReminders/);
  const actions = readFileSync(
    new URL("../convex/emailActions.ts", import.meta.url),
    "utf8",
  );
  assert.match(actions, /api\.resend\.com\/emails/);
  assert.ok(!/console\.(log|error)/.test(actions));
  assert.match(actions, /not_configured/);

  console.log("email tests passed");
} finally {
  await vite.close();
}
