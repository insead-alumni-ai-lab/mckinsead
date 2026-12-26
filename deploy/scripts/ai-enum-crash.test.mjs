import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
    normalizeCategoryData,
    normalizeForces,
    normalizeBcgProducts,
    normalizeBcgQuadrant,
    normalizeAnsoffCells,
    normalizeHypotheses,
    normalizeHypothesisStatus,
    normalizePriority,
    SWOT_KEYS,
    PESTEL_KEYS,
  } = await vite.ssrLoadModule("/src/components/engagement/frameworkData.ts");

  // Regression: 26 Dec 2026 production crash. Framework generation adds
  // top-level citations/estimates; SWOT rendered every key as a quadrant and
  // colors["citations"].bg threw "reading 'bg' of undefined".
  const swot = normalizeCategoryData(
    {
      strengths: ["Strong brand"],
      weaknesses: ["Small team"],
      opportunities: ["New segment"],
      threats: ["Incumbent"],
      citations: [{ claim: "x", source: "[S1] doc", snippet: "y" }],
      estimates: ["Market size — estimate"],
      summary: "Overall…",
    },
    SWOT_KEYS,
  );
  assert.deepEqual(Object.keys(swot), [...SWOT_KEYS]);
  assert.deepEqual(swot.strengths, ["Strong brand"]);
  assert.equal(swot.citations, undefined);

  // Case-insensitive keys, singular aliases, object items, missing keys.
  const messy = normalizeCategoryData(
    { Strength: [{ text: "A" }, "B", 42], THREATS: "Single threat" },
    SWOT_KEYS,
  );
  assert.deepEqual(messy.strengths, ["A", "B", "42"]);
  assert.deepEqual(messy.threats, ["Single threat"]);
  assert.deepEqual(messy.weaknesses, []);
  assert.deepEqual(normalizeCategoryData(null, SWOT_KEYS).strengths, []);
  assert.deepEqual(normalizeCategoryData("nope", PESTEL_KEYS).legal, []);

  const pestel = normalizeCategoryData(
    { political: ["Regulation"], technology: ["AI"], citations: [] },
    PESTEL_KEYS,
  );
  assert.deepEqual(pestel.technological, ["AI"]);
  assert.deepEqual(Object.keys(pestel), [...PESTEL_KEYS]);

  // BCG quadrant labels from creative models.
  assert.equal(normalizeBcgQuadrant("Star"), "star");
  assert.equal(normalizeBcgQuadrant("Cash Cow"), "cash-cow");
  assert.equal(normalizeBcgQuadrant("question_mark"), "question-mark");
  assert.equal(normalizeBcgQuadrant("problem child"), "question-mark");
  assert.equal(normalizeBcgQuadrant("rising-star"), "");
  assert.equal(normalizeBcgQuadrant(undefined), "");

  const products = normalizeBcgProducts({
    products: [
      { name: "A", growth: "25%", share: 65, revenue: "30", quadrant: "STAR" },
      { name: "B", quadrant: "unknown" },
      "junk",
    ],
    citations: [],
  });
  assert.equal(products.length, 2);
  assert.equal(products[0].growth, 25);
  assert.equal(products[0].quadrant, "star");
  assert.equal(products[1].quadrant, "");

  const forces = normalizeForces({
    forces: [{ name: "Rivalry", intensity: 9, notes: "High" }, null],
  });
  assert.deepEqual(forces, [{ name: "Rivalry", intensity: 5, notes: "High" }]);

  const cells = normalizeAnsoffCells({
    cells: [{ label: "Diversification", risk: "High", strategies: "One" }],
  });
  assert.deepEqual(cells[0].strategies, ["One"]);

  // Hypothesis statuses: unknown/cased values must never reach statusConfig.
  assert.equal(normalizeHypothesisStatus("Open"), "open");
  assert.equal(normalizeHypothesisStatus("VALIDATED"), "confirmed");
  assert.equal(normalizeHypothesisStatus("in progress"), "testing");
  assert.equal(normalizeHypothesisStatus("whatever"), "open");
  assert.equal(normalizeHypothesisStatus(undefined), "open");
  assert.equal(normalizePriority("HIGH"), "high");
  assert.equal(normalizePriority("urgent"), "medium");

  const hypotheses = normalizeHypotheses([
    {
      id: "H1",
      text: "Root",
      status: "Validated",
      priority: "HIGH",
      children: [
        { text: "Child", status: "???", priority: "low" },
        "junk",
      ],
    },
    { text: "No children key", status: "rejected" },
    null,
  ]);
  assert.equal(hypotheses.length, 2);
  assert.equal(hypotheses[0].status, "confirmed");
  assert.equal(hypotheses[0].children.length, 1);
  assert.equal(hypotheses[0].children[0].status, "open");
  assert.deepEqual(hypotheses[1].children, []);
  assert.deepEqual(normalizeHypotheses({ not: "array" }), []);

  // Source guards: no unguarded lookup-then-property on AI/user enums.
  const read = path => readFile(new URL(path, import.meta.url), "utf8");
  const canvases = await read(
    "../src/components/engagement/FrameworkCanvases.tsx",
  );
  assert.ok(!canvases.includes("${colors[quadrant].bg}"));
  assert.ok(!canvases.includes("setItems(parsed)"));
  assert.ok(!canvases.includes("setPestelData(parsed)"));
  const hypothesis = await read(
    "../src/components/engagement/HypothesisPanel.tsx",
  );
  assert.ok(!/statusConfig\[(h|c|child)\.status\]\./.test(hypothesis));
  assert.ok(!hypothesis.includes("const st = statusConfig[h.status];"));
  const exportPanel = await read(
    "../src/components/engagement/ExportPanel.tsx",
  );
  assert.ok(exportPanel.includes("themeColors[theme] ??"));
  assert.ok(exportPanel.includes("normalizeCategoryData(parsed, PESTEL_KEYS)"));

  console.log("ai-enum-crash tests passed");
} finally {
  await vite.close();
}
