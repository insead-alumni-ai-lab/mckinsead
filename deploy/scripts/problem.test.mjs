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
    detectProblemLanguage,
    parseProblemReformulation,
    parseProblemData,
    formatProblemForPrompt,
    PROBLEM_LABELS,
  } = await vite.ssrLoadModule("/convex/problem.ts");

  // Language mirroring: FR input -> fr, EN input -> en.
  assert.equal(
    detectProblemLanguage(
      "Nos ventes stagnent depuis deux trimestres et un concurrent a baissé ses prix, je ne sais pas quoi faire pour notre entreprise.",
    ),
    "fr",
  );
  assert.equal(
    detectProblemLanguage(
      "Our sales have stalled for two quarters and a competitor cut prices; should we follow?",
    ),
    "en",
  );
  assert.equal(PROBLEM_LABELS.fr.keyQuestions.includes("Questions clés"), true);
  assert.equal(PROBLEM_LABELS.en.keyQuestions.includes("Key questions"), true);

  // Valid SCQ reformulation parses and normalises lists.
  const reformulation = parseProblemReformulation({
    clearProblem: "Faut-il baisser les prix ou monter en gamme ?",
    situation: "PME SaaS, croissance stable jusqu'ici.",
    complications: ["- Un concurrent moins cher", "Ventes en baisse"],
    keyQuestions: "Nos clients partent-ils pour le prix ?\nPeut-on différencier ?",
    decision: "Politique tarifaire",
    constraints: ["Trésorerie limitée"],
    successCriteria: "Retrouver la croissance sans casser la marge",
    unknowns: ["Pourquoi les clients partent-ils vraiment ?"],
    language: "fr",
  });
  assert.equal(reformulation.complications.length, 2);
  assert.equal(reformulation.complications[0], "Un concurrent moins cher");
  assert.equal(reformulation.keyQuestions.length, 2);
  assert.equal(reformulation.language, "fr");

  // Missing SCQ core is rejected.
  assert.throws(
    () =>
      parseProblemReformulation({
        clearProblem: "x",
        situation: "y",
        complications: [],
        keyQuestions: ["q?"],
      }),
    /Complications/,
  );
  assert.throws(
    () => parseProblemReformulation({ situation: "y" }),
    /clear problem/,
  );
  assert.throws(() => parseProblemReformulation(null), /not an object/);

  // Prompt block only for confirmed data, in the user's language.
  const unconfirmed = {
    rawInput: "raw",
    reformulation,
    confirmed: false,
  };
  assert.equal(formatProblemForPrompt(unconfirmed), "");
  const block = formatProblemForPrompt({ ...unconfirmed, confirmed: true });
  assert.match(block, /Questions clés/);
  assert.match(block, /Problème clair/);
  assert.match(block, /Inconnues à vérifier/);

  // Persisted data round-trips; garbage is null (legacy engagements).
  const stored = JSON.stringify({ ...unconfirmed, confirmed: true, confirmedAt: 123 });
  assert.equal(parseProblemData(stored).confirmed, true);
  assert.equal(parseProblemData(undefined), null);
  assert.equal(parseProblemData("not json"), null);
  assert.equal(parseProblemData("{}"), null);

  console.log("problem reformulation tests passed");
} finally {
  await vite.close();
}
