/**
 * Clear problem reformulation (sprint 10) — pure logic.
 *
 * Most founders/executives don't know how to describe a problem, so
 * the first step of every engagement reformulates their free text
 * into the structure consultants actually start from:
 *   Situation / Complications / Key Questions
 * (Situation / Complications / Questions clés in French), plus the
 * decision, constraints, success criteria and unknowns inside it.
 * The user edits and confirms before SCQA or any generation.
 *
 * This module is pure (no Convex/LLM imports) so it is unit-testable
 * and shared by server actions and the client.
 */

export type ProblemLanguage = "fr" | "en";

export interface ProblemReformulation {
  /** One-sentence clear problem statement. */
  clearProblem: string;
  /** Situation — stable context, what is true today. */
  situation: string;
  /** Complications — what changed / what hurts / what blocks. */
  complications: string[];
  /** Key questions — what must be answered to decide. */
  keyQuestions: string[];
  /** The decision to make, if one is implied. */
  decision: string;
  constraints: string[];
  /** What success looks like, in the user's own terms. */
  successCriteria: string;
  /** Unknowns, phrased as questions — never invented facts. */
  unknowns: string[];
  language: ProblemLanguage;
}

export interface ProblemData {
  rawInput: string;
  reformulation: ProblemReformulation;
  confirmed: boolean;
  confirmedAt?: number;
}

const FR_WORDS = new Set([
  "je",
  "nous",
  "on",
  "les",
  "des",
  "une",
  "est",
  "sont",
  "avec",
  "pour",
  "dans",
  "mais",
  "plus",
  "notre",
  "nos",
  "qui",
  "que",
  "pas",
  "sur",
  "entreprise",
  "clients",
  "marché",
  "croissance",
  "ventes",
  "équipe",
  "depuis",
  "alors",
  "faut",
  "doit",
  "devons",
  "perte",
  "baisse",
]);
const EN_WORDS = new Set([
  "the",
  "we",
  "our",
  "and",
  "with",
  "for",
  "but",
  "growth",
  "sales",
  "customers",
  "market",
  "team",
  "should",
  "since",
  "losing",
  "stalled",
  "company",
  "revenue",
  "competitor",
  "price",
  "quarter",
]);

/** Mirror the user's language: French input -> French, else English. */
export function detectProblemLanguage(text: string): ProblemLanguage {
  const words = text
    .toLowerCase()
    .normalize("NFC")
    .split(/[^a-zà-ÿ]+/)
    .filter(Boolean);
  let fr = 0;
  let en = 0;
  for (const word of words) {
    if (FR_WORDS.has(word)) fr++;
    if (EN_WORDS.has(word)) en++;
  }
  // Accented characters are a strong French signal in this audience.
  if (/[àâéèêëîïôùûüç]/.test(text.toLowerCase())) fr += 2;
  return fr > en ? "fr" : "en";
}

function cleanString(value: unknown, max = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanList(value: unknown, maxItems = 6): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\n|;/)
      : [];
  return items
    .map(item => cleanString(item, 400).replace(/^[-•*\d.)\s]+/, ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Validate/normalise an AI (or user-edited) reformulation.
 * Throws with a plain message when the SCQ core is missing.
 */
export function parseProblemReformulation(
  raw: unknown,
  fallbackLanguage: ProblemLanguage = "en",
): ProblemReformulation {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Reformulation is not an object.");
  }
  const r = raw as Record<string, unknown>;
  const reformulation: ProblemReformulation = {
    clearProblem: cleanString(r.clearProblem, 500),
    situation: cleanString(r.situation),
    complications: cleanList(r.complications),
    keyQuestions: cleanList(r.keyQuestions),
    decision: cleanString(r.decision, 500),
    constraints: cleanList(r.constraints),
    successCriteria: cleanString(r.successCriteria, 500),
    unknowns: cleanList(r.unknowns),
    language:
      r.language === "fr" || r.language === "en"
        ? r.language
        : fallbackLanguage,
  };
  if (!reformulation.clearProblem) {
    throw new Error("Reformulation is missing the clear problem statement.");
  }
  if (!reformulation.situation) {
    throw new Error("Reformulation is missing the Situation.");
  }
  if (reformulation.complications.length === 0) {
    throw new Error("Reformulation is missing Complications.");
  }
  if (reformulation.keyQuestions.length === 0) {
    throw new Error("Reformulation is missing Key Questions.");
  }
  return reformulation;
}

export function parseProblemData(raw?: string | null): ProblemData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.rawInput !== "string") return null;
    return {
      rawInput: parsed.rawInput,
      reformulation: parseProblemReformulation(parsed.reformulation),
      confirmed: parsed.confirmed === true,
      confirmedAt:
        typeof parsed.confirmedAt === "number" ? parsed.confirmedAt : undefined,
    };
  } catch {
    return null;
  }
}

/** Confirmed reformulation as a prompt block for downstream steps. */
export function formatProblemForPrompt(data: ProblemData | null): string {
  if (!data?.confirmed) return "";
  const r = data.reformulation;
  const fr = r.language === "fr";
  return [
    fr
      ? "Problème clarifié et confirmé par l'utilisateur (à traiter comme le cadrage de référence) :"
      : "Clear problem confirmed by the user (treat as the reference framing):",
    `${fr ? "Problème clair" : "Clear problem"}: ${r.clearProblem}`,
    `Situation: ${r.situation}`,
    `${fr ? "Complications" : "Complications"}:\n${r.complications.map(c => `- ${c}`).join("\n")}`,
    `${fr ? "Questions clés" : "Key questions"}:\n${r.keyQuestions.map(q => `- ${q}`).join("\n")}`,
    r.decision
      ? `${fr ? "Décision à prendre" : "Decision to make"}: ${r.decision}`
      : "",
    r.constraints.length
      ? `${fr ? "Contraintes" : "Constraints"}:\n${r.constraints.map(c => `- ${c}`).join("\n")}`
      : "",
    r.successCriteria
      ? `${fr ? "Critère de succès" : "Success looks like"}: ${r.successCriteria}`
      : "",
    r.unknowns.length
      ? `${fr ? "Inconnues à vérifier" : "Unknowns to verify"}:\n${r.unknowns.map(u => `- ${u}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export const PROBLEM_LABELS = {
  fr: {
    title: "Clarifier le problème",
    intro:
      "La plupart des gens ne savent pas décrire un problème — c'est normal. Racontez la situation comme elle vient, on la reformule ensemble en Situation / Complications / Questions clés, et vous validez avant d'aller plus loin.",
    describe: "Racontez ce qui se passe, avec vos mots",
    placeholder:
      "Ex. : « Nos ventes stagnent depuis deux trimestres, un concurrent a baissé ses prix, et je ne sais pas si je dois suivre ou monter en gamme… »",
    prompts: [
      "Qu'est-ce qui a changé récemment ?",
      "Qu'est-ce qui vous empêche de dormir ?",
      "Quelle décision devez-vous prendre, et pour quand ?",
      "Qu'avez-vous déjà essayé ?",
    ],
    reformulate: "Reformuler en problème clair",
    reformulating: "Reformulation…",
    clearProblem: "Problème clair (une phrase)",
    situation: "Situation — où vous en êtes aujourd'hui",
    complications:
      "Complications — ce qui a changé, ce qui bloque (une par ligne)",
    keyQuestions: "Questions clés — ce qu'il faut trancher (une par ligne)",
    decision: "Décision à prendre",
    constraints: "Contraintes (une par ligne)",
    success: "À quoi ressemblerait un succès ?",
    unknowns: "Ce qu'on ne sait pas encore (une question par ligne)",
    confirm: "C'est bien mon problème — continuer",
    confirmed: "Problème clarifié et confirmé",
    editAgain: "Reformuler autrement",
  },
  en: {
    title: "Clarify the problem",
    intro:
      "Most people don't know how to describe a problem — that's normal. Tell it as it comes; we reformulate it together into Situation / Complications / Key Questions, and you confirm before anything else.",
    describe: "Tell us what's happening, in your own words",
    placeholder:
      'e.g. "Sales have stalled for two quarters, a competitor cut prices, and I don\'t know whether to follow or move upmarket…"',
    prompts: [
      "What changed recently?",
      "What keeps you up at night?",
      "What decision do you have to make, and by when?",
      "What have you already tried?",
    ],
    reformulate: "Reformulate into a clear problem",
    reformulating: "Reformulating…",
    clearProblem: "Clear problem (one sentence)",
    situation: "Situation — where you are today",
    complications: "Complications — what changed, what blocks (one per line)",
    keyQuestions: "Key questions — what must be answered (one per line)",
    decision: "Decision to make",
    constraints: "Constraints (one per line)",
    success: "What would success look like?",
    unknowns: "What we don't know yet (one question per line)",
    confirm: "Yes, that's my problem — continue",
    confirmed: "Clear problem confirmed",
    editAgain: "Reformulate differently",
  },
} as const;
