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
    parsePartnerReview,
    parsePartnerReviewData,
    fingerprintUpstream,
    isReviewStale,
    REVIEW_LABELS,
  } = await vite.ssrLoadModule("/convex/partnerReview.ts");

  const review = parsePartnerReview({
    language: "fr",
    verdict: "ready_with_fixes",
    rationale: "Recommandation défendable, mais deux hypothèses portent tout.",
    fragileAssumptions: [
      { assumption: "Le churn reste stable", impact: "low", whyFragile: "Historique court" },
      {
        assumption: "Les clients paieront le premium",
        impact: "high",
        whyFragile: "Aucun test prix",
        citation: "[S1]",
      },
      {
        assumption: "Citation inventée",
        impact: "medium",
        whyFragile: "x",
        citation: "[Étude interne]",
      },
    ],
    blindSpots: ["- Réaction du concurrent", "Capacité d'exécution"],
    boardQuestions: [
      {
        question: "Pourquoi pas baisser les prix ?",
        suggestedAnswer: "Le churn prix est minoritaire [S1].",
        citation: "[S1]",
      },
      { question: "Sans réponse", suggestedAnswer: "" },
    ],
    evidenceGaps: ["Test prix sur 20 clients"],
    killCriteria: ["Si le test prix échoue, abandonner le premium"],
    fixes: [
      { text: "Ajouter le test prix en slide 4", target: "slides" },
      { text: "Corriger la synthèse", target: "nonsense", status: "dismissed", dismissReason: "Déjà fait" },
      "Fix libre",
    ],
  });

  assert.equal(review.language, "fr");
  assert.equal(review.verdict, "ready_with_fixes");
  // Ranked by impact: high first, low last.
  assert.deepEqual(
    review.fragileAssumptions.map(a => a.impact),
    ["high", "medium", "low"],
  );
  assert.equal(review.fragileAssumptions[0].citation, "[S1]");
  // Fabricated citation dropped.
  assert.equal(review.fragileAssumptions[1].citation, undefined);
  assert.deepEqual(review.blindSpots, [
    "Réaction du concurrent",
    "Capacité d'exécution",
  ]);
  // Board question without answer dropped.
  assert.equal(review.boardQuestions.length, 1);
  assert.equal(review.fixes[0].status, "open");
  assert.equal(review.fixes[0].target, "slides");
  assert.equal(review.fixes[1].target, "other");
  assert.equal(review.fixes[1].status, "dismissed");
  assert.equal(review.fixes[1].dismissReason, "Déjà fait");
  assert.ok(review.fixes.every(f => f.id));

  // Invalid verdict defaults to ready_with_fixes, never "ready".
  const defaulted = parsePartnerReview({
    verdict: "excellent",
    rationale: "r",
    fragileAssumptions: ["a"],
    boardQuestions: [{ question: "q?", suggestedAnswer: "a" }],
    fixes: ["f"],
  });
  assert.equal(defaulted.verdict, "ready_with_fixes");
  assert.equal(defaulted.language, "en");

  // Core validation.
  assert.throws(() => parsePartnerReview({ rationale: "r" }), /fragile/);
  assert.throws(
    () =>
      parsePartnerReview({
        fragileAssumptions: ["a"],
        boardQuestions: [{ question: "q?", suggestedAnswer: "a" }],
        fixes: ["f"],
      }),
    /rationale/,
  );

  // Persistence round-trip + staleness fingerprint.
  const upstream = {
    problemData: "{}",
    synthesisData: "answer v1",
    analysisData: "analysis",
    communicationData: "slides",
    memoData: null,
  };
  const basedOn = fingerprintUpstream(upstream);
  const stored = parsePartnerReviewData(
    JSON.stringify({ review, generatedAt: 123, basedOn }),
  );
  assert.equal(stored.generatedAt, 123);
  assert.equal(isReviewStale(stored, basedOn), false);
  assert.equal(
    isReviewStale(
      stored,
      fingerprintUpstream({ ...upstream, synthesisData: "answer v2" }),
    ),
    true,
  );
  assert.equal(isReviewStale(null, basedOn), false);
  assert.equal(parsePartnerReviewData("not json"), null);
  assert.equal(parsePartnerReviewData(null), null);

  assert.equal(REVIEW_LABELS.fr.verdicts.not_ready, "Pas encore prêt");
  assert.equal(REVIEW_LABELS.en.verdicts.ready, "Ready to decide");

  console.log("partner-review tests passed");
} finally {
  await vite.close();
}
