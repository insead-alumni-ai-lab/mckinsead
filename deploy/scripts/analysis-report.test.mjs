import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.ts", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const markdown = await readFile(
    new URL("../analysis-sample.md", import.meta.url),
    "utf8",
  );
  const {
    parseAnalysisInputs,
    parseAnalysisReport,
    validateAnalysisRevision,
  } = await vite.ssrLoadModule("/src/components/engagement/analysisReport.ts");
  const { formatHypothesesForAnalysis } = await vite.ssrLoadModule(
    "/src/components/engagement/analysisPrompt.ts",
  );
  const { AnalysisReportView } = await vite.ssrLoadModule(
    "/src/components/engagement/AnalysisReport.tsx",
  );
  const { escapeHtml } = await vite.ssrLoadModule(
    "/src/components/engagement/ExportPanel.tsx",
  );
  const report = parseAnalysisReport(markdown);
  const savedInput = "Cash reserves cover sixteen months.";
  const markup = renderToStaticMarkup(
    React.createElement(AnalysisReportView, {
      markdown,
      gapResponses: { "H4.1": savedInput },
      savedGapResponses: { "H4.1": savedInput },
      savingGapId: null,
      onGapResponseChange: () => {},
      onSaveGapResponse: () => {},
    }),
  );

  assert.equal(report.title, "Practical Test Plan for Hotep Strategic Hypotheses");
  assert.match(report.prioritizationLogic, /killer criteria/);
  assert.equal(report.tests.length, 4);
  assert.equal(report.tests[0].id, "H4.1");
  assert.equal(
    report.tests[0].method,
    "Financial forensic review + scenario modeling.",
  );
  assert.equal(report.tests[0].steps.length, 4);
  assert.match(report.tests[0].metrics, /Months of runway/);
  assert.match(report.tests[0].support, /Runway < 12 months/);
  assert.match(report.tests[0].reject, /Runway ≥ 18 months/);
  assert.match(report.tests[0].dataGaps, /Founder’s personal burn rate/);
  assert.match(report.dataGapFlag, /Critical missing data/);
  assert.deepEqual(parseAnalysisInputs('{"H4.1":"Current runway is 16 months."}'), {
    "H4.1": "Current runway is 16 months.",
  });
  assert.deepEqual(parseAnalysisInputs("not-json"), {});
  assert.equal(
    escapeHtml(`<script>alert("x")</script> & 'test'`),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;",
  );
  const updatedMarkdown = markdown.replace(
    "Runway < 12 months",
    "Runway below 12 months",
  );
  assert.equal(
    validateAnalysisRevision(markdown, updatedMarkdown),
    updatedMarkdown,
  );
  assert.throws(
    () => validateAnalysisRevision(markdown, ""),
    /previous analysis was kept/,
  );
  const withoutLastTest = markdown.slice(0, markdown.indexOf("#### **Test H4.4"));
  assert.throws(
    () => validateAnalysisRevision(markdown, withoutLastTest),
    /H4\.4/,
  );
  const withoutMetrics = markdown.replace("**Metrics:**", "**Measurement:**");
  assert.throws(
    () => validateAnalysisRevision(markdown, withoutMetrics),
    /H4\.1/,
  );
  const formattedHypotheses = formatHypothesesForAnalysis(
    JSON.stringify([
      {
        id: "H1",
        text: "The product can scale",
        status: "confirmed",
        evidence: "Pilot results",
        children: [
          {
            id: "H1.1",
            text: "Partners will adopt",
            status: "rejected",
          },
        ],
      },
    ]),
  );
  assert.match(formattedHypotheses, /H1 \[CONFIRMED\]: The product can scale/);
  assert.match(formattedHypotheses, /Evidence: Pilot results/);
  assert.match(formattedHypotheses, /H1\.1 \[REJECTED\]: Partners will adopt/);
  assert.match(markup, /Execution steps/);
  assert.match(markup, /Supports the hypothesis/);
  assert.match(markup, /Rejects the hypothesis/);
  assert.match(markup, /What information can you provide/);
  assert.match(markup, /id="gap-response-H4\.4"/);
  assert.match(markup, /Update response/);
  assert.match(markup, /Saved to this engagement/);
  assert.match(markup, /Cash reserves cover sixteen months/);
  assert.match(markup, /3\/4/);
  assert.match(markup, /View complete generated analysis/);
  assert.doesNotMatch(markup, /\*\*|####/);
  console.log("analysis sample is parsed into complete, actionable test sections");
} finally {
  await vite.close();
}
