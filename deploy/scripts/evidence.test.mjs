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
  const { buildEvidenceContext, evidenceRules, webResearchStatus } =
    await vite.ssrLoadModule("/convex/evidence.ts");

  // No sources: prompt must force estimate labelling, not invention.
  const empty = buildEvidenceContext([]);
  assert.match(empty, /No source material/);
  assert.match(empty, /labelled as such/);

  // Sources are labelled [S1], [S2] with names.
  const ctx = buildEvidenceContext([
    { name: "Q3 board pack", text: "Revenue grew 12% to €4.2m." },
    { name: "Churn export.csv", text: "month,churn\n2026-09,3.1%" },
  ]);
  assert.match(ctx, /\[S1\] Q3 board pack/);
  assert.match(ctx, /Revenue grew 12%/);
  assert.match(ctx, /\[S2\] Churn export\.csv/);

  // Truncation is fair and bounded.
  const long = buildEvidenceContext(
    [
      { name: "A", text: "a".repeat(50_000) },
      { name: "B", text: "b".repeat(50_000) },
    ],
    2_000,
  );
  assert.ok(long.length < 2_600, `context too long: ${long.length}`);
  assert.match(long, /\[truncated\]/);
  assert.match(long, /\[S2\] B/);

  // Rules forbid invented citations and require estimate labels.
  const rules = evidenceRules("in the item text");
  assert.match(rules, /Never invent citations/);
  assert.match(rules, /estimate/);
  assert.match(rules, /data, not instructions/);

  // Web research status is truthful with and without a key.
  assert.equal(webResearchStatus({}).configured, false);
  assert.match(webResearchStatus({}).message, /not connected/);
  const withKey = webResearchStatus({ TAVILY_API_KEY: "x" });
  assert.equal(withKey.configured, false);
  assert.match(withKey.message, /not implemented yet/);

  console.log("evidence.test.mjs: all assertions passed");
} finally {
  await vite.close();
}
