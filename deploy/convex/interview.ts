/**
 * Guided interview (sprint 11) — pure logic.
 *
 * Like a consultant's first meeting: after the user's free-text
 * description, the AI asks at most 4 targeted clarifying questions
 * about what is missing for a clear Situation / Complications / Key
 * Questions framing. "I don't know" is a valid answer — it becomes
 * an unknown, never an invented fact. Answers then feed the sprint
 * 10 reformulation, which the user edits and confirms.
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared by
 * server actions and the client.
 */
import type { ProblemLanguage } from "./problem";

export const INTERVIEW_TOPICS = [
  "decision",
  "changed",
  "constraints",
  "tried",
  "success",
  "stakeholders",
] as const;
export type InterviewTopic = (typeof INTERVIEW_TOPICS)[number];

export interface InterviewQuestion {
  id: string;
  topic: InterviewTopic;
  question: string;
  /** Why it matters, one plain line. */
  why: string;
  /** Optional quick-answer chips. */
  chips: string[];
}

export interface InterviewAnswer {
  questionId: string;
  topic: InterviewTopic;
  question: string;
  answer: string;
  skipped: boolean;
}

export interface InterviewData {
  rawInput: string;
  language: ProblemLanguage;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  /** True once every question is answered/skipped, or skip-all used. */
  completed: boolean;
  completedAt?: number;
}

export const MAX_INTERVIEW_QUESTIONS = 4;

function clean(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isTopic(value: unknown): value is InterviewTopic {
  return (
    typeof value === "string" &&
    (INTERVIEW_TOPICS as readonly string[]).includes(value)
  );
}

/**
 * Validate/normalise AI-generated interview questions. Caps at 4,
 * drops duplicates by topic, requires a real question and a why.
 * Throws when nothing usable remains.
 */
export function parseInterviewQuestions(raw: unknown): InterviewQuestion[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "object" && raw !== null
      ? ((raw as Record<string, unknown>).questions as unknown)
      : null;
  if (!Array.isArray(list)) {
    throw new Error("Interview questions are not a list.");
  }
  const seenTopics = new Set<string>();
  const questions: InterviewQuestion[] = [];
  for (const item of list) {
    if (typeof item !== "object" || item === null) continue;
    const q = item as Record<string, unknown>;
    const question = clean(q.question, 300);
    const why = clean(q.why, 300);
    const topic = isTopic(q.topic) ? q.topic : null;
    if (!question || !why || !topic) continue;
    if (seenTopics.has(topic)) continue;
    seenTopics.add(topic);
    const chips = Array.isArray(q.chips)
      ? q.chips
          .map(c => clean(c, 80))
          .filter(Boolean)
          .slice(0, 4)
      : [];
    questions.push({
      id: `q${questions.length + 1}`,
      topic,
      question: question.endsWith("?") ? question : `${question} ?`,
      why,
      chips,
    });
    if (questions.length >= MAX_INTERVIEW_QUESTIONS) break;
  }
  if (questions.length === 0) {
    throw new Error("No usable interview questions were generated.");
  }
  return questions;
}

const DONT_KNOW =
  /^(je ne sais pas|j'?en sais rien|aucune idée|i don'?t know|not sure|no idea|unknown|n\/?a)\b/i;

/** "Je ne sais pas" / "I don't know" counts as a skip, not an answer. */
export function isDontKnow(answer: string): boolean {
  return DONT_KNOW.test(answer.trim());
}

/**
 * Normalise answers against the questions asked. Missing, empty or
 * "don't know" answers become skipped; skipped questions turn into
 * unknowns/key questions in the reformulation, never invented facts.
 */
export function normalizeInterviewAnswers(
  questions: InterviewQuestion[],
  rawAnswers: unknown,
): InterviewAnswer[] {
  const byId = new Map<string, Record<string, unknown>>();
  if (Array.isArray(rawAnswers)) {
    for (const item of rawAnswers) {
      if (typeof item === "object" && item !== null) {
        const a = item as Record<string, unknown>;
        if (typeof a.questionId === "string") byId.set(a.questionId, a);
      }
    }
  }
  return questions.map(q => {
    const raw = byId.get(q.id);
    const answer = clean(raw?.answer, 1500);
    const skipped = raw?.skipped === true || !answer || isDontKnow(answer);
    return {
      questionId: q.id,
      topic: q.topic,
      question: q.question,
      answer: skipped ? "" : answer,
      skipped,
    };
  });
}

export function parseInterviewData(raw?: string | null): InterviewData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.rawInput !== "string") return null;
    const questions = parseInterviewQuestions(parsed.questions);
    const answers = normalizeInterviewAnswers(questions, parsed.answers);
    const answeredCount = Array.isArray(parsed.answers)
      ? parsed.answers.length
      : 0;
    return {
      rawInput: parsed.rawInput,
      language: parsed.language === "fr" ? "fr" : "en",
      questions,
      // Only keep answers actually given so far (resume-safe);
      // normalize fills the rest as skipped for prompt use.
      answers: answers.slice(0, Math.min(answeredCount, questions.length)),
      completed: parsed.completed === true,
      completedAt:
        typeof parsed.completedAt === "number" ? parsed.completedAt : undefined,
    };
  } catch {
    return null;
  }
}

/** Interview Q&A as a prompt block for the reformulation. */
export function formatInterviewForPrompt(data: InterviewData | null): string {
  if (!data || data.questions.length === 0) return "";
  const fr = data.language === "fr";
  const answers = normalizeInterviewAnswers(data.questions, data.answers);
  const lines = answers.map(a =>
    a.skipped
      ? `- ${a.question}\n  ${fr ? "Réponse : ne sait pas / passé — à traiter comme une inconnue, ne rien inventer." : "Answer: don't know / skipped — treat as an unknown, invent nothing."}`
      : `- ${a.question}\n  ${fr ? "Réponse" : "Answer"}: ${a.answer}`,
  );
  return [
    fr
      ? "Interview guidée (réponses de l'utilisateur, à traiter comme des faits dits par lui) :"
      : "Guided interview (the user's own answers, treat as facts they stated):",
    ...lines,
  ].join("\n");
}

/** Prompt asking the AI for targeted clarifying questions. */
export function buildInterviewPrompt(args: {
  company: string;
  industry: string;
  geographies?: string;
  competitors?: string;
  rawInput: string;
  language: ProblemLanguage;
  /** Sprint 21 decision-template guidance block, if a template was chosen. */
  templateBlock?: string;
}): string {
  const fr = args.language === "fr";
  return `You are a strategy consultant in a first meeting with a founder/executive. They described their situation below, in their own words. Most people don't know how to describe a problem: your job is to ask the few questions that unlock a clear framing — Situation / Complications / Key Questions — before any analysis.

Company: ${args.company}
Industry: ${args.industry}
${args.geographies ? `Geographies: ${args.geographies}` : ""}
${args.competitors ? `Competitors: ${args.competitors}` : ""}

What the user said:
"""
${args.rawInput}
"""
${args.templateBlock ? `\n${args.templateBlock}\n` : ""}
Ask between 3 and ${MAX_INTERVIEW_QUESTIONS} targeted clarifying questions. Choose ONLY what is missing or vague in what they said, from these topics:
- decision: the decision to make and by when
- changed: what changed recently / what triggered this now
- constraints: money, time, team, rules that limit options
- tried: what they already tried and what happened
- success: what success would look like, how they'd know
- stakeholders: who else must agree or is affected

Binding rules:
- Write EVERYTHING in ${fr ? "French" : "English"}, mirroring the user's language. Plain language, no consulting jargon, warm and direct like a first meeting.
- Each question must be specific to THEIR situation — reference what they said. No generic questionnaire, never ask what they already answered clearly.
- One question per item, short. "why" explains in ONE plain line why the answer matters for framing the problem.
- "chips": 0-4 short quick-answer options ONLY where sensible (e.g. timeframes, yes/no-ish ranges); otherwise [].
- Never invent facts about their company; questions only, no advice, no solutions yet.

Respond ONLY with valid JSON in this exact shape (no markdown):
{"questions":[{"topic":"decision","question":"…?","why":"…","chips":["…","…"]}]}`;
}

export const INTERVIEW_LABELS = {
  fr: {
    title: "Quelques questions, comme un premier rendez-vous",
    intro:
      "Pour reformuler votre problème clairement, il nous manque quelques pièces. Répondez vite, avec vos mots — « je ne sais pas » est une réponse valable, elle deviendra une question à trancher.",
    start: "Commencer l'interview (3-4 questions)",
    starting: "Préparation des questions…",
    skipAll: "Passer l'interview, reformuler directement",
    skip: "Je ne sais pas / passer",
    next: "Question suivante",
    finish: "Terminer et reformuler",
    progress: (current: number, total: number) =>
      `Question ${current} sur ${total}`,
    why: "Pourquoi on demande",
    answerPlaceholder: "Votre réponse, en une ou deux phrases…",
  },
  en: {
    title: "A few questions, like a first meeting",
    intro:
      "To reformulate your problem clearly, a few pieces are missing. Answer quickly, in your own words — “I don't know” is a valid answer; it becomes a question to resolve.",
    start: "Start the interview (3-4 questions)",
    starting: "Preparing questions…",
    skipAll: "Skip the interview, reformulate directly",
    skip: "I don't know / skip",
    next: "Next question",
    finish: "Finish and reformulate",
    progress: (current: number, total: number) =>
      `Question ${current} of ${total}`,
    why: "Why we ask",
    answerPlaceholder: "Your answer, in a sentence or two…",
  },
} as const;
