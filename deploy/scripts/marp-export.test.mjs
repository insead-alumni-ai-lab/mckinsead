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
    buildDeckSlides,
    buildMarpMarkdown,
    buildStandaloneHtml,
    deckFileStem,
    escapeMermaidLabel,
    escapeMarkdownText,
    mermaidForVisual,
  } = await vite.ssrLoadModule("/src/components/engagement/marpDeck.ts");
  const { buildVisuals } = await vite.ssrLoadModule(
    "/src/components/engagement/chartData.ts",
  );

  const visuals = buildVisuals(
    [
      {
        framework: "bcg",
        status: "done",
        data: JSON.stringify({
          products: [
            { name: "Core: SaaS [EU]", growth: 18, share: 35, revenue: 12, quadrant: "star" },
            { name: 'Legacy "box"', growth: 2, share: 60, revenue: 20, quadrant: "cash-cow" },
          ],
          citations: [{ claim: "Market grows", source: "[S1] Report" }],
          estimates: ["share is estimated"],
        }),
      },
      {
        framework: "porter5",
        status: "done",
        data: JSON.stringify({
          forces: [{ name: "Rivalry; intense", intensity: 4, notes: "price war" }],
        }),
      },
      {
        framework: "swot",
        status: "done",
        data: JSON.stringify({
          strengths: ["Brand <script>alert(1)</script>"],
          weaknesses: [],
          opportunities: ["New segment"],
          threats: [],
        }),
      },
      {
        framework: "value_chain",
        status: "done",
        data: JSON.stringify({
          primary: [
            { activity: "Inbound", cost: 10, diff: "low" },
            { activity: "Sales (direct)", cost: 25, diff: "high" },
          ],
          support: ["HR"],
        }),
      },
    ],
    JSON.stringify([
      { text: "Price is the blocker", children: [{ text: "Churn cites price" }] },
    ]),
  );
  assert.equal(visuals.length, 5);

  const input = {
    company: "Acme & Fils",
    industry: "SaaS",
    question: "Grow or harvest?",
    slides: [
      {
        title: "Premium wins: churn is not price-led",
        body: "- Churn cites onboarding\n- Willingness to pay is up\n---\n# not a heading",
        sources: ["[S1] Report"],
      },
    ],
    visuals,
    theme: "navy",
    brand: { name: "Acme Conseil", accent: "ff8800" },
    date: "December 24, 2026",
  };

  // Slide model: cover + message + appendix divider + one per visual.
  const deck = buildDeckSlides(input);
  assert.equal(deck.length, 3 + visuals.length);
  assert.equal(deck[0].kind, "cover");
  assert.match(deck[1].notes, /\[S1\] Report/);
  assert.ok(deck.slice(3).every(s => s.mermaid));

  // Mermaid escaping: no grammar-breaking characters survive.
  const evil = escapeMermaidLabel('a"]; evil --> b["x <script>');
  assert.ok(!/["[\]{}()<>|#;]/.test(evil), evil);
  for (const visual of visuals) {
    const diagram = mermaidForVisual(visual);
    assert.ok(diagram, visual.kind);
    assert.ok(!diagram.includes("<script>"), diagram);
    assert.ok(!diagram.includes('"] ;'), diagram);
  }
  assert.match(mermaidForVisual(visuals[0]), /^quadrantChart/);
  assert.match(mermaidForVisual(visuals[0]), /Core SaaS EU: \[0\.\d+, 0\.\d+\]/);
  assert.match(mermaidForVisual(visuals[1]), /▓▓▓▓░ 4\/5/);
  assert.match(mermaidForVisual(visuals[3]), /flowchart LR/);
  assert.match(mermaidForVisual(visuals[4]), /flowchart TD/);

  // Markdown: Marp front-matter, separators, notes, footnotes, escaping.
  const md = buildMarpMarkdown(input);
  assert.match(md, /^---\nmarp: true\ntheme: default\npaginate: true\nsize: 16:9/);
  assert.match(md, /style: \|/);
  assert.match(md, /#ff8800/); // brand accent in CSS theme
  assert.match(md, /## Premium wins: churn is not price-led/);
  assert.match(md, /```mermaid\nquadrantChart/);
  assert.match(md, /<!-- Sources supporting this slide: \[S1\] Report -->/);
  assert.match(md, /Estimates \(no source attached\): share is estimated/);
  assert.match(md, /Source: \[S1\] Report — Market grows/);
  // Body cannot create extra slides or headings, or inject HTML.
  assert.ok(md.includes("\\---"));
  assert.ok(md.includes("\\# not a heading"));
  assert.ok(!md.includes("<script>"));
  assert.equal(escapeMarkdownText("a < b"), "a &lt; b");
  const separators = md.split("\n").filter(l => l === "---").length;
  assert.equal(separators, 2 + deck.length - 1);

  // Standalone HTML: self-contained, print stylesheet, escaped, SVG inline.
  const fakeSvg = new Map([[deck[3].mermaid, "<svg><text>ok</text></svg>"]]);
  const html = buildStandaloneHtml(input, fakeSvg);
  assert.match(html, /@page \{ size: 13\.333in 7\.5in; margin: 0; \}/);
  assert.match(html, /page-break-after: always/);
  assert.ok(html.includes("<svg><text>ok</text></svg>"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!/src=|href="http/.test(html), "no external references");
  assert.match(html, /Acme &amp; Fils/);
  // Without rendered diagrams the source is shown, never a CDN script.
  const htmlNoSvg = buildStandaloneHtml(input);
  assert.match(htmlNoSvg, /mermaid-source/);
  assert.ok(!htmlNoSvg.includes("cdn"));

  assert.equal(
    deckFileStem("Société Générale!", new Date("2026-12-24T00:00:00Z")),
    "Societe_Generale_strategy_2026-12-24",
  );

  console.log("marp-export tests passed");
} finally {
  await vite.close();
}
