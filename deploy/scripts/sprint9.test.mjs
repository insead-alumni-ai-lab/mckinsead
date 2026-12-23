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
    visualForFramework,
    visualForHypotheses,
    bcgPoint,
    porterBarPercent,
    researchDefaultOn,
  } = await vite.ssrLoadModule("/src/components/engagement/chartData.ts");

  // Autopilot research defaults on only when Tavily is configured.
  assert.equal(researchDefaultOn(true), true);
  assert.equal(researchDefaultOn(false), false);
  assert.equal(researchDefaultOn(undefined), false);
  assert.equal(researchDefaultOn(null), false);

  // Inline visual lookup: real data only, status respected.
  const bcg = visualForFramework(
    "bcg",
    JSON.stringify({
      products: [
        { name: "Core", growth: 4, share: 32, revenue: 8, quadrant: "cash-cow" },
      ],
      estimates: ["Core growth — estimate"],
    }),
    "done",
  );
  assert.equal(bcg.kind, "bcg");
  assert.equal(bcg.estimated, true);
  assert.equal(visualForFramework("bcg", "{}", "done"), null);
  assert.equal(visualForFramework("bcg", null, "done"), null);
  assert.equal(
    visualForFramework("bcg", JSON.stringify({ products: [] }), "generating"),
    null,
  );
  assert.equal(visualForFramework("pestel", "{}", "done"), null);

  const porter = visualForFramework(
    "porter5",
    JSON.stringify({ forces: [{ name: "Rivalry", intensity: 9, notes: "x" }] }),
    "done",
  );
  assert.equal(porter.forces[0].intensity, 5); // clamped 1-5

  const tree = visualForHypotheses(
    JSON.stringify([{ text: "Retention drives growth", children: [{ text: "Churn < 2%" }] }]),
  );
  assert.equal(tree.kind, "hypothesisTree");
  assert.equal(tree.roots[0].children[0], "Churn < 2%");
  assert.equal(visualForHypotheses("not json"), null);
  assert.equal(visualForHypotheses(null), null);

  // BCG scaling: higher share -> right, higher growth -> up, clamped.
  const bubbles = [
    { growth: 4, share: 32 },
    { growth: 28, share: 6 },
  ];
  const core = bcgPoint(bubbles[0], bubbles);
  const newer = bcgPoint(bubbles[1], bubbles);
  assert.ok(core.x > newer.x);
  assert.ok(newer.y < core.y);
  const extreme = bcgPoint({ growth: 500, share: 500 }, bubbles);
  assert.ok(extreme.x <= 98 && extreme.y >= 2);

  assert.equal(porterBarPercent(5), 100);
  assert.equal(porterBarPercent(0), 0);
  assert.equal(porterBarPercent(2.5), 50);

  console.log("sprint9 tests passed");
} finally {
  await vite.close();
}
