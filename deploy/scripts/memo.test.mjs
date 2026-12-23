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
  const { parseDecisionMemo, parseMemoData, renderMemoMarkdown, MEMO_LABELS } =
    await vite.ssrLoadModule("/convex/memo.ts");

  const memo = parseDecisionMemo({
    title: "Politique tarifaire — décision",
    language: "fr",
    recommendation: "Monter en gamme plutôt que suivre la baisse de prix.",
    situation: "PME SaaS, croissance stable jusqu'ici.",
    complications: ["- Un concurrent moins cher", "Ventes en baisse"],
    keyQuestions: ["Nos clients partent-ils pour le prix ?"],
    evidence: [
      { claim: "Le churn prix reste minoritaire", citation: "[S1]" },
      { claim: "Citation inventée", citation: "[Source interne]" },
      "Fait sans citation",
    ],
    estimates: ["~15% de marge en plus si premium"],
    risks: ["Perte des clients sensibles au prix"],
    unknowns: ["Élasticité réelle inconnue"],
    decisionNeeded: "Valider la montée en gamme cette semaine.",
    nextSteps: [
      { action: "Tester l'offre premium sur 10 comptes", owner: "", date: "" },
      "Préparer la grille tarifaire",
    ],
  });
  assert.equal(memo.complications[0], "Un concurrent moins cher");
  assert.equal(memo.evidence[0].citation, "[S1]");
  // Malformed citations are dropped, never rendered as sources.
  assert.equal(memo.evidence[1].citation, undefined);
  assert.equal(memo.nextSteps.length, 2);
  assert.equal(memo.nextSteps[1].owner, "");

  // Core sections are required.
  assert.throws(
    () => parseDecisionMemo({ ...memo, recommendation: "" }),
    /recommendation/,
  );
  assert.throws(
    () => parseDecisionMemo({ ...memo, complications: [] }),
    /Complications/,
  );
  assert.throws(() => parseDecisionMemo(null), /not an object/);

  // Persistence round-trip; legacy/garbage data parses to null.
  const stored = JSON.stringify({ memo, generatedAt: 123, editedAt: 456 });
  const parsed = parseMemoData(stored);
  assert.equal(parsed.memo.title, memo.title);
  assert.equal(parsed.generatedAt, 123);
  assert.equal(parseMemoData(undefined), null);
  assert.equal(parseMemoData("not json"), null);
  assert.equal(parseMemoData(JSON.stringify({ memo: {} })), null);

  // Markdown: answer first, SCQ, citations kept, estimates labelled,
  // owner/date placeholders when unset.
  const md = renderMemoMarkdown(memo, {
    company: "Acme",
    date: "24/12/2026",
  });
  assert.match(md, /^# Politique tarifaire/);
  assert.ok(
    md.indexOf(MEMO_LABELS.fr.recommendation) <
      md.indexOf(MEMO_LABELS.fr.situation),
  );
  assert.match(md, /Questions clés/);
  assert.match(md, /\[S1\]/);
  assert.doesNotMatch(md, /Source interne/);
  assert.match(md, /\(estimation\)/);
  assert.match(md, /Responsable: ___/);
  assert.match(md, /Décision demandée/);

  // English labels mirror.
  const en = parseDecisionMemo({ ...memo, language: "en" });
  assert.match(renderMemoMarkdown(en), /Key questions/);
  assert.match(renderMemoMarkdown(en), /Decision needed/);

  console.log("memo tests passed");
} finally {
  await vite.close();
}
