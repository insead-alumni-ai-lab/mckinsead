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
    parseInterviewQuestions,
    normalizeInterviewAnswers,
    parseInterviewData,
    formatInterviewForPrompt,
    buildInterviewPrompt,
    isDontKnow,
    INTERVIEW_LABELS,
    MAX_INTERVIEW_QUESTIONS,
  } = await vite.ssrLoadModule("/convex/interview.ts");

  // Validation: caps at 4, dedupes topics, drops invalid, adds "?".
  const questions = parseInterviewQuestions({
    questions: [
      {
        topic: "decision",
        question: "Quelle décision devez-vous prendre, et pour quand",
        why: "Sans échéance, pas de cadrage.",
        chips: ["Ce mois-ci", "Ce trimestre", "Pas d'échéance", "x", "y"],
      },
      { topic: "decision", question: "Doublon ?", why: "dup", chips: [] },
      { topic: "bogus", question: "Bad topic ?", why: "x" },
      { topic: "changed", question: "Qu'est-ce qui a changé ?", why: "Déclencheur." },
      { topic: "constraints", question: "Quelles limites ?", why: "Options réelles." },
      { topic: "success", question: "Un succès, ce serait quoi ?", why: "Critère." },
      { topic: "tried", question: "Déjà essayé ?", why: "Éviter de répéter." },
    ],
  });
  assert.equal(questions.length, MAX_INTERVIEW_QUESTIONS);
  assert.equal(questions[0].id, "q1");
  assert.match(questions[0].question, /\?$/);
  assert.equal(questions[0].chips.length, 4);
  assert.throws(() => parseInterviewQuestions({ questions: [] }), /No usable/);
  assert.throws(() => parseInterviewQuestions(null), /not a list/);

  // Skip handling: empty, explicit skip and "je ne sais pas".
  assert.equal(isDontKnow("Je ne sais pas"), true);
  assert.equal(isDontKnow("I don't know yet"), true);
  assert.equal(isDontKnow("On a trois mois de trésorerie"), false);
  const answers = normalizeInterviewAnswers(questions, [
    { questionId: "q1", answer: "Choisir nos prix avant mars" },
    { questionId: "q2", answer: "Je ne sais pas" },
    { questionId: "q3", skipped: true },
    // q4 missing entirely
  ]);
  assert.equal(answers[0].skipped, false);
  assert.equal(answers[1].skipped, true);
  assert.equal(answers[1].answer, "");
  assert.equal(answers[2].skipped, true);
  assert.equal(answers[3].skipped, true);

  // Prompt block: answers as facts, skips as unknowns, FR mirroring.
  const block = formatInterviewForPrompt({
    rawInput: "Nos ventes stagnent",
    language: "fr",
    questions,
    answers,
    completed: true,
  });
  assert.match(block, /Interview guidée/);
  assert.match(block, /Choisir nos prix avant mars/);
  assert.match(block, /ne sait pas \/ passé/);
  assert.equal(formatInterviewForPrompt(null), "");

  // Persisted data round-trips and resumes mid-interview.
  const stored = JSON.stringify({
    rawInput: "Nos ventes stagnent",
    language: "fr",
    questions,
    answers: answers.slice(0, 2),
    completed: false,
  });
  const parsed = parseInterviewData(stored);
  assert.equal(parsed.questions.length, 4);
  assert.equal(parsed.answers.length, 2);
  assert.equal(parsed.completed, false);
  assert.equal(parseInterviewData("not json"), null);
  assert.equal(parseInterviewData(undefined), null);

  // Prompt assembly: FR, topics, cap, no-invention rules.
  const prompt = buildInterviewPrompt({
    company: "Acme",
    industry: "SaaS",
    rawInput: "Nos ventes stagnent depuis deux trimestres.",
    language: "fr",
  });
  assert.match(prompt, /French/);
  assert.match(prompt, /between 3 and 4/);
  assert.match(prompt, /decision:/);
  assert.match(prompt, /stakeholders:/);
  assert.match(prompt, /Never invent facts/);
  assert.match(prompt, /Nos ventes stagnent/);
  assert.match(INTERVIEW_LABELS.fr.skip, /Je ne sais pas/);
  assert.match(INTERVIEW_LABELS.en.skip, /I don't know/);

  console.log("guided interview tests passed");
} finally {
  await vite.close();
}
