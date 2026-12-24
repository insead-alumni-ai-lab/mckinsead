/**
 * One-page decision memo (sprint 12) — pure logic.
 *
 * From a completed/near-completed engagement, a founder can generate
 * a one-page memo to send to a co-founder or board: the clear
 * problem (Situation / Complications / Questions clés, sprint 10),
 * the recommendation first, key evidence with [S#] citations,
 * labelled estimates, risks & unknowns, and the decision needed
 * with next steps. Editable before export; exportable as
 * print/PDF and copyable markdown/email text.
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared
 * by the server action and the client.
 */
import type { ProblemLanguage } from "./problem";

export interface MemoEvidence {
  claim: string;
  /** "[S#]" citation label, when a source supports the claim. */
  citation?: string;
}

export interface MemoNextStep {
  action: string;
  owner: string;
  date: string;
}

export interface DecisionMemo {
  title: string;
  language: ProblemLanguage;
  /** Answer first: the recommendation in 1-3 sentences. */
  recommendation: string;
  situation: string;
  complications: string[];
  keyQuestions: string[];
  evidence: MemoEvidence[];
  /** Figures/claims without a source — always labelled estimates. */
  estimates: string[];
  risks: string[];
  /** Unknowns / data gaps still open. */
  unknowns: string[];
  decisionNeeded: string;
  nextSteps: MemoNextStep[];
}

export interface MemoData {
  memo: DecisionMemo;
  generatedAt: number;
  editedAt?: number;
}

function cleanString(value: unknown, max = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanList(value: unknown, maxItems = 6): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\n/)
      : [];
  return items
    .map(item => cleanString(item, 500).replace(/^[-•*\d.)\s]+/, ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanEvidence(value: unknown): MemoEvidence[] {
  if (!Array.isArray(value)) return [];
  const out: MemoEvidence[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const claim = cleanString(entry, 500);
      if (claim) out.push({ claim });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const claim = cleanString(e.claim, 500);
    if (!claim) continue;
    const rawCitation = cleanString(e.citation, 20);
    // Only well-formed [S#] labels survive; anything else is dropped
    // so a memo can never carry a fabricated-looking citation.
    const citation = /^\[S\d+\]$/.test(rawCitation) ? rawCitation : undefined;
    out.push(citation ? { claim, citation } : { claim });
    if (out.length >= 6) break;
  }
  return out;
}

function cleanNextSteps(value: unknown): MemoNextStep[] {
  if (!Array.isArray(value)) return [];
  const out: MemoNextStep[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const action = cleanString(entry, 400);
      if (action) out.push({ action, owner: "", date: "" });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const s = entry as Record<string, unknown>;
    const action = cleanString(s.action, 400);
    if (!action) continue;
    out.push({
      action,
      owner: cleanString(s.owner, 80),
      date: cleanString(s.date, 40),
    });
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * Validate/normalise an AI-generated or user-edited memo.
 * Throws with a plain message when the core is missing.
 */
export function parseDecisionMemo(
  raw: unknown,
  fallbackLanguage: ProblemLanguage = "en",
): DecisionMemo {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Memo is not an object.");
  }
  const r = raw as Record<string, unknown>;
  const memo: DecisionMemo = {
    title: cleanString(r.title, 200),
    language:
      r.language === "fr" || r.language === "en"
        ? r.language
        : fallbackLanguage,
    recommendation: cleanString(r.recommendation, 900),
    situation: cleanString(r.situation),
    complications: cleanList(r.complications),
    keyQuestions: cleanList(r.keyQuestions),
    evidence: cleanEvidence(r.evidence),
    estimates: cleanList(r.estimates),
    risks: cleanList(r.risks),
    unknowns: cleanList(r.unknowns),
    decisionNeeded: cleanString(r.decisionNeeded, 600),
    nextSteps: cleanNextSteps(r.nextSteps),
  };
  if (!memo.recommendation) {
    throw new Error("Memo is missing the recommendation.");
  }
  if (!memo.situation) {
    throw new Error("Memo is missing the Situation.");
  }
  if (memo.complications.length === 0) {
    throw new Error("Memo is missing Complications.");
  }
  if (memo.keyQuestions.length === 0) {
    throw new Error("Memo is missing Key Questions.");
  }
  if (!memo.decisionNeeded) {
    throw new Error("Memo is missing the decision needed.");
  }
  return memo;
}

export function parseMemoData(raw?: string | null): MemoData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      memo: parseDecisionMemo(parsed.memo),
      generatedAt:
        typeof parsed.generatedAt === "number" ? parsed.generatedAt : 0,
      editedAt:
        typeof parsed.editedAt === "number" ? parsed.editedAt : undefined,
    };
  } catch {
    return null;
  }
}

export const MEMO_LABELS = {
  fr: {
    title: "Mémo de décision (une page)",
    intro:
      "Un mémo d'une page à envoyer à un associé ou un board : problème clair, recommandation d'abord, preuves citées, estimations étiquetées, risques, et la décision demandée.",
    generate: "Générer le mémo",
    regenerate: "Régénérer",
    generating: "Rédaction du mémo…",
    needWork:
      "Terminez d'abord une synthèse, une analyse ou des slides — le mémo se construit à partir de ce travail.",
    recommendation: "Recommandation",
    situation: "Situation",
    complications: "Complications",
    keyQuestions: "Questions clés",
    evidence: "Preuves clés",
    estimates: "Estimations — sans source attachée",
    risks: "Risques",
    unknowns: "Inconnues / données manquantes",
    decisionNeeded: "Décision demandée",
    nextSteps: "Prochaines étapes",
    owner: "Responsable",
    date: "Date",
    save: "Enregistrer les modifications",
    saved: "Enregistré ✓",
    copy: "Copier (markdown / email)",
    copied: "Copié ✓",
    print: "Imprimer / PDF",
    editHint:
      "Modifiez librement avant d'exporter — une ligne par point pour les listes.",
    estimateTag: "estimation",
  },
  en: {
    title: "One-page decision memo",
    intro:
      "A one-page memo to send to a co-founder or board: clear problem, recommendation first, cited evidence, labelled estimates, risks, and the decision needed.",
    generate: "Generate memo",
    regenerate: "Regenerate",
    generating: "Writing the memo…",
    needWork:
      "Complete a synthesis, analysis or slides first — the memo is built from that work.",
    recommendation: "Recommendation",
    situation: "Situation",
    complications: "Complications",
    keyQuestions: "Key questions",
    evidence: "Key evidence",
    estimates: "Estimates — no source attached",
    risks: "Risks",
    unknowns: "Unknowns / data gaps",
    decisionNeeded: "Decision needed",
    nextSteps: "Next steps",
    owner: "Owner",
    date: "Date",
    save: "Save changes",
    saved: "Saved ✓",
    copy: "Copy (markdown / email)",
    copied: "Copied ✓",
    print: "Print / PDF",
    editHint: "Edit freely before exporting — one line per item for lists.",
    estimateTag: "estimate",
  },
} as const;

/**
 * Render the memo as markdown — the copy/email format, and the
 * basis for the print view. Estimates stay labelled; citations
 * stay attached to their claims.
 */
export function renderMemoMarkdown(
  memo: DecisionMemo,
  meta: { company?: string; date?: string } = {},
): string {
  const L = MEMO_LABELS[memo.language];
  const lines: string[] = [];
  lines.push(`# ${memo.title || L.title}`);
  const metaLine = [meta.company, meta.date].filter(Boolean).join(" · ");
  if (metaLine) lines.push(metaLine);
  lines.push("", `## ${L.recommendation}`, memo.recommendation);
  lines.push("", `## ${L.situation}`, memo.situation);
  const list = (heading: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push("", `## ${heading}`, ...items.map(i => `- ${i}`));
  };
  list(L.complications, memo.complications);
  list(L.keyQuestions, memo.keyQuestions);
  if (memo.evidence.length > 0) {
    lines.push(
      "",
      `## ${L.evidence}`,
      ...memo.evidence.map(
        e => `- ${e.claim}${e.citation ? ` ${e.citation}` : ""}`,
      ),
    );
  }
  list(
    L.estimates,
    memo.estimates.map(e =>
      e.toLowerCase().includes(L.estimateTag) ? e : `${e} (${L.estimateTag})`,
    ),
  );
  list(L.risks, memo.risks);
  list(L.unknowns, memo.unknowns);
  lines.push("", `## ${L.decisionNeeded}`, memo.decisionNeeded);
  if (memo.nextSteps.length > 0) {
    lines.push(
      "",
      `## ${L.nextSteps}`,
      ...memo.nextSteps.map(s => {
        const suffix = [
          s.owner ? `${L.owner}: ${s.owner}` : `${L.owner}: ___`,
          s.date ? `${L.date}: ${s.date}` : `${L.date}: ___`,
        ].join(" · ");
        return `- ${s.action} (${suffix})`;
      }),
    );
  }
  return lines.join("\n");
}
