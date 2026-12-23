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
  const { lintDeck, lintSummary } = await vite.ssrLoadModule(
    "/src/components/engagement/deckLint.ts",
  );
  const { buildVisuals, visualFootnotes } = await vite.ssrLoadModule(
    "/src/components/engagement/chartData.ts",
  );

  // Empty deck is the only hard error at deck level.
  const empty = lintDeck([]);
  assert.equal(empty.length, 1);
  assert.equal(empty[0].severity, "error");
  assert.equal(empty[0].rule, "empty-deck");

  // Topic title + unsourced numbers + missing so-what are flagged.
  const weak = lintDeck([
    { title: "Market Overview", body: "The market is €4.2bn and grows 12% a year.", sources: [] },
    { title: "Market Overview", body: "Competitors are active.", sources: [] },
    { title: "Expand into Germany now", body: "Demand is proven.\nTherefore we should enter in Q1.", sources: ["[S1] Board pack"] },
  ]);
  const rules = weak.map(i => i.rule);
  assert.ok(rules.includes("topic-title"), rules.join(","));
  assert.ok(rules.includes("duplicate-title"));
  assert.ok(rules.includes("unsourced-numbers"));
  assert.ok(rules.includes("missing-so-what"));
  assert.equal(lintSummary(weak).errors, 0);

  // Labelled estimates are not flagged as unsourced.
  const labelled = lintDeck([
    { title: "Grow share to 20% by 2028", body: "Share reaches ~20% (estimate — no source).\nTherefore invest now.", sources: [] },
    { title: "Cut churn below 2%", body: "Churn is the leak.\nNext step: fund onboarding fixes.", sources: [] },
    { title: "Fund the plan from cash cows", body: "Core funds growth.\nWe should reallocate budget.", sources: [] },
  ]);
  assert.ok(!labelled.some(i => i.rule === "unsourced-numbers"), JSON.stringify(labelled));

  // Chart mapping: only real structured data, estimates flagged.
  const visuals = buildVisuals(
    [
      {
        framework: "bcg",
        status: "done",
        data: JSON.stringify({
          products: [
            { name: "Core", growth: 4, share: 32, revenue: 8, quadrant: "cash-cow" },
            { name: "New", growth: 28, share: 6, revenue: 1, quadrant: "question-mark" },
            { name: "Broken", growth: "x", share: 5 },
          ],
          citations: [{ claim: "Core revenue €8m", source: "[S1] P&L" }],
          estimates: ["New growth 28% — estimate"],
        }),
      },
      {
        framework: "porter5",
        status: "done",
        data: JSON.stringify({
          forces: [{ name: "Rivalry", intensity: 9, notes: "Price war" }],
        }),
      },
      { framework: "swot", status: "generating", data: "{}" },
      { framework: "ansoff", status: "done", data: "not json" },
    ],
    JSON.stringify([
      { id: "H1", text: "Germany entry pays back in 18 months", children: [{ id: "H1.1", text: "Demand exists" }] },
    ]),
  );
  assert.deepEqual(visuals.map(v => v.kind), ["bcg", "porter", "hypothesisTree"]);
  assert.equal(visuals[0].bubbles.length, 2);
  assert.equal(visuals[0].estimated, true);
  assert.match(visualFootnotes(visuals[0]).join("\n"), /Estimates \(no source attached\)/);
  assert.match(visualFootnotes(visuals[0]).join("\n"), /Source: \[S1\] P&L/);
  assert.equal(visuals[1].forces[0].intensity, 5); // clamped

  console.log("deck-lint + chartData tests passed");
} finally {
  await vite.close();
}
