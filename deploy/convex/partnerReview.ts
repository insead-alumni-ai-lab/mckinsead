/**
 * Partner review / red team (sprint 14) — pure logic.
 *
 * Before the final deck/memo, a partner-level review attacks the
 * recommendation: verdict, fragile assumptions ranked by impact,
 * blind spots, toughest board/investor questions with grounded
 * suggested answers, evidence gaps to close before deciding, kill
 * criteria (what would change the recommendation), and concrete
 * fixes the user can apply or dismiss with a reason.
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared
 * by the server action and the client.
 */
import type { ProblemLanguage } from "./problem";

export type ReviewVerdict = "ready" | "ready_with_fixes" | "not_ready";
export type ImpactLevel = "high" | "medium" | "low";
export type FixTarget = "synthesis" | "slides" | "memo" | "evidence" | "other";
export type FixStatus = "open" | "applied" | "dismissed";

export interface FragileAssumption {
  assumption: string;
  impact: ImpactLevel;
  whyFragile: string;
  citation?: string;
}

export interface BoardQuestion {
  question: string;
  suggestedAnswer: string;
  citation?: string;
}

export interface ReviewFix {
  id: string;
  text: string;
  target: FixTarget;
  status: FixStatus;
  dismissReason?: string;
}

export interface PartnerReview {
  language: ProblemLanguage;
  verdict: ReviewVerdict;
  rationale: string;
  fragileAssumptions: FragileAssumption[];
  blindSpots: string[];
  boardQuestions: BoardQuestion[];
  evidenceGaps: string[];
  killCriteria: string[];
  fixes: ReviewFix[];
}

export interface PartnerReviewData {
  review: PartnerReview;
  generatedAt: number;
  editedAt?: number;
  /** Fingerprint of upstream work the review was based on. */
  basedOn: string;
}

function cleanString(value: unknown, max = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanList(value: unknown, maxItems = 8): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\n/)
      : [];
  return items
    .map(item => cleanString(item, 600).replace(/^[-•*\d.)\s]+/, ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

function cleanCitation(value: unknown): string | undefined {
  const raw = cleanString(value, 20);
  // Only well-formed [S#] labels survive; anything else is dropped
  // so a review can never carry a fabricated-looking citation.
  return /^\[S\d+\]$/.test(raw) ? raw : undefined;
}

const IMPACT_RANK: Record<ImpactLevel, number> = { high: 0, medium: 1, low: 2 };

function cleanAssumptions(value: unknown): FragileAssumption[] {
  if (!Array.isArray(value)) return [];
  const out: FragileAssumption[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const assumption = cleanString(entry, 500);
      if (assumption)
        out.push({ assumption, impact: "medium", whyFragile: "" });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const assumption = cleanString(e.assumption, 500);
    if (!assumption) continue;
    const impact: ImpactLevel =
      e.impact === "high" || e.impact === "low" ? e.impact : "medium";
    const citation = cleanCitation(e.citation);
    out.push({
      assumption,
      impact,
      whyFragile: cleanString(e.whyFragile, 500),
      ...(citation ? { citation } : {}),
    });
    if (out.length >= 8) break;
  }
  // Ranked by impact, stable within a level.
  return out
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        IMPACT_RANK[a.item.impact] - IMPACT_RANK[b.item.impact] ||
        a.index - b.index,
    )
    .map(({ item }) => item);
}

function cleanBoardQuestions(value: unknown): BoardQuestion[] {
  if (!Array.isArray(value)) return [];
  const out: BoardQuestion[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const question = cleanString(e.question, 500);
    const suggestedAnswer = cleanString(e.suggestedAnswer, 800);
    if (!question || !suggestedAnswer) continue;
    const citation = cleanCitation(e.citation);
    out.push({
      question,
      suggestedAnswer,
      ...(citation ? { citation } : {}),
    });
    if (out.length >= 8) break;
  }
  return out;
}

const FIX_TARGETS: FixTarget[] = [
  "synthesis",
  "slides",
  "memo",
  "evidence",
  "other",
];

function cleanFixes(value: unknown): ReviewFix[] {
  if (!Array.isArray(value)) return [];
  const out: ReviewFix[] = [];
  for (const entry of value) {
    const index = out.length;
    if (typeof entry === "string") {
      const text = cleanString(entry, 500);
      if (text)
        out.push({
          id: `fix-${index + 1}`,
          text,
          target: "other",
          status: "open",
        });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const text = cleanString(e.text, 500);
    if (!text) continue;
    const target = FIX_TARGETS.includes(e.target as FixTarget)
      ? (e.target as FixTarget)
      : "other";
    const status: FixStatus =
      e.status === "applied" || e.status === "dismissed" ? e.status : "open";
    const dismissReason = cleanString(e.dismissReason, 400);
    out.push({
      id: cleanString(e.id, 40) || `fix-${index + 1}`,
      text,
      target,
      status,
      ...(status === "dismissed" && dismissReason ? { dismissReason } : {}),
    });
    if (out.length >= 10) break;
  }
  return out;
}

/**
 * Validate/normalise an AI-generated or user-edited review.
 * Throws with a plain message when the core is missing.
 */
export function parsePartnerReview(
  raw: unknown,
  fallbackLanguage: ProblemLanguage = "en",
): PartnerReview {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Partner review is not an object.");
  }
  const r = raw as Record<string, unknown>;
  const verdict: ReviewVerdict =
    r.verdict === "ready" || r.verdict === "not_ready"
      ? r.verdict
      : "ready_with_fixes";
  const review: PartnerReview = {
    language:
      r.language === "fr" || r.language === "en"
        ? r.language
        : fallbackLanguage,
    verdict,
    rationale: cleanString(r.rationale, 900),
    fragileAssumptions: cleanAssumptions(r.fragileAssumptions),
    blindSpots: cleanList(r.blindSpots),
    boardQuestions: cleanBoardQuestions(r.boardQuestions),
    evidenceGaps: cleanList(r.evidenceGaps),
    killCriteria: cleanList(r.killCriteria),
    fixes: cleanFixes(r.fixes),
  };
  if (!review.rationale) {
    throw new Error("Partner review is missing the verdict rationale.");
  }
  if (review.fragileAssumptions.length === 0) {
    throw new Error("Partner review is missing fragile assumptions.");
  }
  if (review.boardQuestions.length === 0) {
    throw new Error("Partner review is missing board questions.");
  }
  if (review.fixes.length === 0) {
    throw new Error("Partner review is missing concrete fixes.");
  }
  return review;
}

export function parsePartnerReviewData(
  raw?: string | null,
): PartnerReviewData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      review: parsePartnerReview(parsed.review),
      generatedAt:
        typeof parsed.generatedAt === "number" ? parsed.generatedAt : 0,
      editedAt:
        typeof parsed.editedAt === "number" ? parsed.editedAt : undefined,
      basedOn: typeof parsed.basedOn === "string" ? parsed.basedOn : "",
    };
  } catch {
    return null;
  }
}

/**
 * Fingerprint of the upstream work a review judges. When any of it
 * changes after generation, the review is stale and should be re-run.
 * Simple deterministic hash — change detection, not security.
 */
export function fingerprintUpstream(parts: {
  problemData?: string | null;
  synthesisData?: string | null;
  analysisData?: string | null;
  communicationData?: string | null;
  memoData?: string | null;
}): string {
  const joined = [
    parts.problemData ?? "",
    parts.synthesisData ?? "",
    parts.analysisData ?? "",
    parts.communicationData ?? "",
    parts.memoData ?? "",
  ].join("\u0000");
  let hash = 5381;
  for (let i = 0; i < joined.length; i++) {
    hash = ((hash << 5) + hash + joined.charCodeAt(i)) >>> 0;
  }
  return `${joined.length}:${hash.toString(36)}`;
}

export function isReviewStale(
  data: PartnerReviewData | null,
  currentFingerprint: string,
): boolean {
  if (!data) return false;
  return data.basedOn !== "" && data.basedOn !== currentFingerprint;
}

export const REVIEW_LABELS = {
  fr: {
    title: "Revue partner / red team",
    intro:
      "Avant le deck et le mémo finaux, un associé sceptique attaque la recommandation : hypothèses fragiles, angles morts, questions dures d'un board, et corrections concrètes.",
    generate: "Lancer la revue partner",
    regenerate: "Relancer la revue",
    generating: "Le partner relit et attaque…",
    needWork:
      "Terminez d'abord la synthèse ou les slides — la revue juge une recommandation existante.",
    stale:
      "Le travail en amont a changé depuis cette revue — relancez-la avant de décider.",
    verdict: "Verdict",
    verdicts: {
      ready: "Prêt à décider",
      ready_with_fixes: "Prêt, avec corrections",
      not_ready: "Pas encore prêt",
    },
    fragileAssumptions: "Hypothèses fragiles (par impact)",
    blindSpots: "Angles morts",
    boardQuestions: "Questions dures d'un board / investisseur",
    suggestedAnswer: "Réponse suggérée",
    evidenceGaps: "Preuves à obtenir avant de décider",
    killCriteria: "Ce qui changerait la recommandation (kill criteria)",
    fixes: "Corrections concrètes",
    fixTargets: {
      synthesis: "Synthèse",
      slides: "Slides",
      memo: "Mémo",
      evidence: "Preuves",
      other: "Autre",
    },
    impact: {
      high: "Impact élevé",
      medium: "Impact moyen",
      low: "Impact faible",
    },
    markApplied: "Marquer comme appliquée",
    applied: "Appliquée ✓",
    dismiss: "Écarter",
    dismissed: "Écartée",
    dismissReasonPlaceholder: "Pourquoi écarter cette correction ?",
    reopen: "Rouvrir",
    save: "Enregistrer les modifications",
    saved: "Enregistré ✓",
    editHint:
      "Modifiez librement — une ligne par point pour les listes. Appliquez chaque correction dans la synthèse, les slides ou le mémo, ou écartez-la avec une raison.",
  },
  en: {
    title: "Partner review / red team",
    intro:
      "Before the final deck and memo, a sceptical partner attacks the recommendation: fragile assumptions, blind spots, tough board questions, and concrete fixes.",
    generate: "Run partner review",
    regenerate: "Re-run review",
    generating: "The partner is reading and pushing back…",
    needWork:
      "Complete the synthesis or slides first — the review judges an existing recommendation.",
    stale:
      "The upstream work changed since this review — re-run it before deciding.",
    verdict: "Verdict",
    verdicts: {
      ready: "Ready to decide",
      ready_with_fixes: "Ready, with fixes",
      not_ready: "Not ready yet",
    },
    fragileAssumptions: "Fragile assumptions (by impact)",
    blindSpots: "Blind spots",
    boardQuestions: "Toughest board / investor questions",
    suggestedAnswer: "Suggested answer",
    evidenceGaps: "Evidence to close before deciding",
    killCriteria: "What would change the recommendation (kill criteria)",
    fixes: "Concrete fixes",
    fixTargets: {
      synthesis: "Synthesis",
      slides: "Slides",
      memo: "Memo",
      evidence: "Evidence",
      other: "Other",
    },
    impact: { high: "High impact", medium: "Medium impact", low: "Low impact" },
    markApplied: "Mark applied",
    applied: "Applied ✓",
    dismiss: "Dismiss",
    dismissed: "Dismissed",
    dismissReasonPlaceholder: "Why dismiss this fix?",
    reopen: "Reopen",
    save: "Save changes",
    saved: "Saved ✓",
    editHint:
      "Edit freely — one line per item for lists. Apply each fix in the synthesis, slides or memo, or dismiss it with a reason.",
  },
} as const;
