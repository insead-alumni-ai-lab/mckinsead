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
    buildEvidenceContext,
    createTavilyProvider,
    evidenceRules,
    getWebResearchProvider,
    mapTavilyResults,
    webResearchStatus,
  } = await vite.ssrLoadModule("/convex/evidence.ts");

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
  assert.equal(withKey.configured, true);
  assert.equal(withKey.provider, "Tavily");
  const braveOnly = webResearchStatus({ BRAVE_SEARCH_API_KEY: "x" });
  assert.equal(braveOnly.configured, false);
  assert.match(braveOnly.message, /not implemented yet/);
  assert.equal(getWebResearchProvider({}), null);
  assert.equal(
    getWebResearchProvider({ BRAVE_SEARCH_API_KEY: "x" }),
    null,
  );

  // Tavily payload mapping: valid entries kept with title+URL
  // names, duplicates and malformed entries dropped.
  const mapped = mapTavilyResults({
    query: "coffee market",
    results: [
      {
        title: "Coffee market report",
        url: "https://example.com/coffee",
        content: "The market grew 6% in 2025.",
        score: 0.91,
      },
      {
        title: "Duplicate",
        url: "https://example.com/coffee",
        content: "Same URL again.",
        score: 0.5,
      },
      { title: "No content", url: "https://example.com/empty" },
      { title: "No URL", content: "orphan" },
      null,
    ],
  });
  assert.equal(mapped.length, 1);
  assert.match(mapped[0].name, /Coffee market report/);
  assert.match(mapped[0].name, /example\.com\/coffee/);
  assert.match(mapped[0].text, /Source URL: https:\/\/example\.com\/coffee/);
  assert.match(mapped[0].text, /grew 6%/);
  assert.deepEqual(mapTavilyResults(null), []);
  assert.deepEqual(mapTavilyResults({ results: "nope" }), []);

  // Provider calls Tavily with Bearer auth and maps the reply
  // (mocked fetch — no real API call, no real key).
  let seenUrl = "";
  let seenInit = null;
  const provider = createTavilyProvider("test-key", async (url, init) => {
    seenUrl = url;
    seenInit = init;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            title: "Result",
            url: "https://example.org/a",
            content: "Snippet text.",
            score: 0.8,
          },
        ],
      }),
    };
  });
  const found = await provider.search("market size");
  assert.equal(seenUrl, "https://api.tavily.com/search");
  assert.equal(seenInit.method, "POST");
  assert.equal(seenInit.headers.Authorization, "Bearer test-key");
  assert.equal(JSON.parse(seenInit.body).query, "market size");
  assert.equal(found.length, 1);
  assert.match(found[0].text, /Snippet text/);

  // HTTP failure throws without leaking the key.
  const failing = createTavilyProvider("secret-key", async () => ({
    ok: false,
    status: 401,
    json: async () => ({}),
  }));
  await assert.rejects(
    () => failing.search("q"),
    err =>
      /HTTP 401/.test(err.message) && !err.message.includes("secret-key"),
  );

  console.log("evidence.test.mjs: all assertions passed");
} finally {
  await vite.close();
}
