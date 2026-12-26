// Normalisation of AI-generated framework / hypothesis JSON.
//
// Framework generation asks the model for the framework shape PLUS top-level
// "citations" and "estimates" fields (evidence layer). Canvases must never
// render those extra keys as framework quadrants/categories: doing so crashed
// production on 26 Dec 2026 (`colors[quadrant].bg` on the "citations" key,
// reading 'bg' of undefined) as soon as a model actually returned them.
//
// Everything here is pure and defensive: unknown keys are dropped, known keys
// are matched case-insensitively (with a few synonyms models commonly emit),
// and values are coerced to the shape the canvases render. A malformed or
// creative model response degrades to empty/neutral UI, never a crash.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Coerce an unknown value to a list of display strings. */
export function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(item => {
      if (typeof item === "string") return [item];
      if (typeof item === "number" || typeof item === "boolean") {
        return [String(item)];
      }
      if (isRecord(item)) {
        // Models sometimes emit [{ "text": "..." }] / [{ "item": "..." }].
        for (const key of ["text", "item", "label", "name", "description"]) {
          if (typeof item[key] === "string") return [item[key] as string];
        }
      }
      return [];
    });
  }
  if (typeof value === "string" && value.trim()) return [value];
  return [];
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.replace("%", "").trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

const KEY_ALIASES: Record<string, string> = {
  // SWOT
  strength: "strengths",
  weakness: "weaknesses",
  opportunity: "opportunities",
  threat: "threats",
  // PESTEL
  politics: "political",
  economy: "economic",
  economics: "economic",
  society: "social",
  technology: "technological",
  tech: "technological",
  environment: "environmental",
  law: "legal",
};

/**
 * Pick only the known category keys out of parsed framework JSON, as string
 * arrays. Extra top-level fields (citations, estimates, summary, …) are
 * dropped; missing categories come back as empty arrays.
 */
export function normalizeCategoryData(
  parsed: unknown,
  keys: readonly string[],
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const key of keys) out[key] = [];
  if (!isRecord(parsed)) return out;
  for (const [rawKey, value] of Object.entries(parsed)) {
    const lowered = rawKey.trim().toLowerCase();
    const key = KEY_ALIASES[lowered] ?? lowered;
    if (key in out) out[key] = asStringArray(value);
  }
  return out;
}

export const SWOT_KEYS = [
  "strengths",
  "weaknesses",
  "opportunities",
  "threats",
] as const;

export const PESTEL_KEYS = [
  "political",
  "economic",
  "social",
  "technological",
  "environmental",
  "legal",
] as const;

export type PorterForce = { name: string; intensity: number; notes: string };

export function normalizeForces(parsed: unknown): PorterForce[] {
  const list = isRecord(parsed) ? parsed.forces : parsed;
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).map(force => ({
    name: asString(force.name),
    intensity: Math.min(5, Math.max(0, asNumber(force.intensity))),
    notes: asString(force.notes),
  }));
}

const BCG_QUADRANTS: Record<string, string> = {
  star: "star",
  stars: "star",
  "cash-cow": "cash-cow",
  "cash cow": "cash-cow",
  cash_cow: "cash-cow",
  cashcow: "cash-cow",
  "question-mark": "question-mark",
  "question mark": "question-mark",
  question_mark: "question-mark",
  questionmark: "question-mark",
  "problem child": "question-mark",
  dog: "dog",
  dogs: "dog",
};

/** Normalise a BCG quadrant label; unknown labels become "" (neutral badge). */
export function normalizeBcgQuadrant(value: unknown): string {
  if (typeof value !== "string") return "";
  return BCG_QUADRANTS[value.trim().toLowerCase()] ?? "";
}

export type BcgProduct = {
  name: string;
  growth: number;
  share: number;
  revenue: number;
  quadrant: string;
};

export function normalizeBcgProducts(parsed: unknown): BcgProduct[] {
  const list = isRecord(parsed) ? parsed.products : parsed;
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).map(product => ({
    name: asString(product.name),
    growth: asNumber(product.growth),
    share: asNumber(product.share),
    revenue: asNumber(product.revenue),
    quadrant: normalizeBcgQuadrant(product.quadrant),
  }));
}

export type AnsoffCell = { label: string; risk: string; strategies: string[] };

export function normalizeAnsoffCells(parsed: unknown): AnsoffCell[] {
  const list = isRecord(parsed) ? parsed.cells : parsed;
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).map(cell => ({
    label: asString(cell.label),
    risk: asString(cell.risk),
    strategies: asStringArray(cell.strategies),
  }));
}

export type SipocRow = {
  suppliers: string;
  inputs: string;
  process: string;
  outputs: string;
  customers: string;
};

export function normalizeSipocRows(parsed: unknown): SipocRow[] {
  const list = isRecord(parsed) ? parsed.rows : parsed;
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).map(row => ({
    suppliers: asString(row.suppliers),
    inputs: asString(row.inputs),
    process: asString(row.process),
    outputs: asString(row.outputs),
    customers: asString(row.customers),
  }));
}

export type ValueChainActivity = {
  activity: string;
  cost: number;
  diff: string;
  notes: string;
};

export function normalizeValueChain(parsed: unknown): {
  primary: ValueChainActivity[];
  support: string[];
} {
  if (!isRecord(parsed)) return { primary: [], support: [] };
  const primary = Array.isArray(parsed.primary)
    ? parsed.primary.filter(isRecord).map(activity => ({
        activity: asString(activity.activity),
        cost: asNumber(activity.cost),
        diff: asString(activity.diff),
        notes: asString(activity.notes),
      }))
    : [];
  return { primary, support: asStringArray(parsed.support) };
}

export function normalizeRootCause(parsed: unknown): {
  problem: string;
  whys: string[];
  ishikawa: Array<{ name: string; items: string[] }>;
} {
  if (!isRecord(parsed)) return { problem: "", whys: [], ishikawa: [] };
  const ishikawa = Array.isArray(parsed.ishikawa)
    ? parsed.ishikawa.filter(isRecord).map(category => ({
        name: asString(category.name),
        items: asStringArray(category.items),
      }))
    : [];
  return {
    problem: asString(parsed.problem),
    whys: asStringArray(parsed.whys),
    ishikawa,
  };
}

// ─── Hypotheses ───────────────────────────────────────────────────────────────

export const HYPOTHESIS_STATUSES = [
  "open",
  "testing",
  "confirmed",
  "rejected",
] as const;

const STATUS_ALIASES: Record<string, string> = {
  open: "open",
  pending: "open",
  untested: "open",
  todo: "open",
  testing: "testing",
  "in progress": "testing",
  in_progress: "testing",
  "in-progress": "testing",
  validated: "confirmed",
  confirmed: "confirmed",
  proven: "confirmed",
  true: "confirmed",
  rejected: "rejected",
  refuted: "rejected",
  disproven: "rejected",
  false: "rejected",
};

/** Normalise a hypothesis status; anything unknown falls back to "open". */
export function normalizeHypothesisStatus(value: unknown): string {
  if (typeof value !== "string") return "open";
  return STATUS_ALIASES[value.trim().toLowerCase()] ?? "open";
}

export function normalizePriority(value: unknown): string {
  if (typeof value !== "string") return "medium";
  const lowered = value.trim().toLowerCase();
  return ["high", "medium", "low"].includes(lowered) ? lowered : "medium";
}

export type HypothesisChild = {
  id: string;
  text: string;
  status: string;
  evidence?: string;
  priority?: string;
};

export type Hypothesis = HypothesisChild & { children: HypothesisChild[] };

function normalizeChild(
  raw: unknown,
  fallbackId: string,
): HypothesisChild | null {
  if (!isRecord(raw)) return null;
  return {
    id: asString(raw.id) || fallbackId,
    text: asString(raw.text),
    status: normalizeHypothesisStatus(raw.status),
    ...(typeof raw.evidence === "string" ? { evidence: raw.evidence } : {}),
    priority: normalizePriority(raw.priority),
  };
}

/** Normalise a parsed hypothesis tree (saved data or fresh AI output). */
export function normalizeHypotheses(parsed: unknown): Hypothesis[] {
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item, index) => {
    const root = normalizeChild(item, `H${index + 1}`);
    if (!root) return [];
    const rawChildren =
      isRecord(item) && Array.isArray(item.children) ? item.children : [];
    const children = rawChildren.flatMap((child, childIndex) => {
      const normalized = normalizeChild(child, `${root.id}.${childIndex + 1}`);
      return normalized ? [normalized] : [];
    });
    return [{ ...root, children }];
  });
}
