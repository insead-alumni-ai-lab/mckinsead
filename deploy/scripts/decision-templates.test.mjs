import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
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
    DECISION_TEMPLATES,
    FRAMEWORK_IDS,
    getDecisionTemplate,
    isDecisionTemplateId,
    recommendedFrameworks,
    templatePromptBlock,
  } = await vite.ssrLoadModule("/convex/decisionTemplates.ts");
  const { buildInterviewPrompt } =
    await vite.ssrLoadModule("/convex/interview.ts");

  test("8 decision templates with complete FR/EN guidance", () => {
    assert.equal(DECISION_TEMPLATES.length, 8);
    const ids = DECISION_TEMPLATES.map(t => t.id);
    assert.deepEqual(ids, [
      "market-entry",
      "pricing",
      "pivot",
      "fundraising",
      "key-hire",
      "competitor-response",
      "cost-margin",
      "product-launch",
    ]);
    for (const tpl of DECISION_TEMPLATES) {
      assert.ok(tpl.frameworks.length >= 3 && tpl.frameworks.length < 8);
      for (const fw of tpl.frameworks) assert.ok(FRAMEWORK_IDS.includes(fw));
      for (const lang of ["fr", "en"]) {
        assert.ok(tpl.starterQuestions[lang].length >= 3, tpl.id);
        assert.ok(tpl.evidenceChecklist[lang].length >= 3, tpl.id);
        assert.ok(tpl.exampleProblem[lang].length > 20, tpl.id);
        // Example is labelled as an example, never user facts.
        assert.match(tpl.exampleProblem[lang], /^(Example|Exemple)/);
      }
    }
  });

  test("lookup, validation and recommended frameworks", () => {
    assert.equal(getDecisionTemplate("pricing")?.id, "pricing");
    assert.equal(getDecisionTemplate("nope"), undefined);
    assert.equal(getDecisionTemplate(undefined), undefined);
    assert.ok(isDecisionTemplateId("pivot"));
    assert.ok(!isDecisionTemplateId("sample"));
    assert.ok(!isDecisionTemplateId(42));
    assert.deepEqual(recommendedFrameworks("pricing"), [
      "porter5",
      "swot",
      "bcg",
    ]);
    assert.equal(recommendedFrameworks(undefined).length, 8);
    assert.equal(recommendedFrameworks("unknown").length, 8);
  });

  test("prompt block guides without inventing facts", () => {
    const fr = templatePromptBlock("pricing", "fr");
    assert.match(fr, /pricing/);
    assert.match(fr, /EXEMPLE UNIQUEMENT/);
    assert.match(fr, /jamais à inventer/);
    const en = templatePromptBlock("market-entry", "en");
    assert.match(en, /EXAMPLE ONLY/);
    assert.match(en, /never invent/);
    assert.equal(templatePromptBlock(undefined, "en"), "");
    assert.equal(templatePromptBlock("unknown", "fr"), "");
  });

  test("interview prompt carries the template block", () => {
    const prompt = buildInterviewPrompt({
      company: "Acme",
      industry: "SaaS",
      rawInput: "We hesitate on pricing.",
      language: "en",
      templateBlock: templatePromptBlock("pricing", "en"),
    });
    assert.match(prompt, /Decision type chosen by the user: pricing/);
    const plain = buildInterviewPrompt({
      company: "Acme",
      industry: "SaaS",
      rawInput: "We hesitate.",
      language: "en",
    });
    assert.doesNotMatch(plain, /Decision type/);
  });

  test("wiring: creation stores only known templates, autopilot pre-selects", () => {
    const engagements = readFileSync(
      new URL("../convex/engagements.ts", import.meta.url),
      "utf8",
    );
    assert.match(engagements, /isDecisionTemplateId\(args\.template\)/);
    const autopilot = readFileSync(
      new URL("../src/components/engagement/AutopilotPanel.tsx", import.meta.url),
      "utf8",
    );
    assert.match(autopilot, /recommendedFrameworks\(engagement\.template\)/);
    assert.match(autopilot, /frameworks: activeFrameworks\.map/);
    const dashboard = readFileSync(
      new URL("../src/pages/DashboardPage.tsx", import.meta.url),
      "utf8",
    );
    assert.match(dashboard, /DECISION_TEMPLATES\.map/);
    assert.equal(
      dashboard.split("template: selectedTemplate || undefined").length - 1,
      2,
    );
  });
} finally {
  await vite.close();
}
