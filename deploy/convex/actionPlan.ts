/**
 * 90-day action plan + KPI tracking (sprint 15) — pure logic.
 *
 * After the recommendation, execution like a real mission:
 * initiatives prioritised by impact/effort, owner placeholders,
 * milestones at 30/60/90 days, a KPI per initiative (metric,
 * baseline/target placeholders, weekly check), dependencies/risks,
 * first-week actions, a status per initiative, and weekly
 * check-in entries (KPI value + note, timestamped).
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared
 * by the server action, the engagement panel and the dashboard.
 */
import type { ProblemLanguage } from "./problem";

export type PlanLevel = "high" | "medium" | "low";
export type InitiativeStatus =
  | "not_started"
  | "in_progress"
  | "done"
  | "blocked";
export type MilestoneHorizon = 30 | 60 | 90;

export interface PlanMilestone {
  horizon: MilestoneHorizon;
  text: string;
  done: boolean;
}

export interface PlanKpi {
  metric: string;
  /** "___" until the user fills the real baseline — never invented. */
  baseline: string;
  target: string;
  cadence: string;
}

export interface PlanInitiative {
  id: string;
  title: string;
  why: string;
  impact: PlanLevel;
  effort: PlanLevel;
  /** "___" until assigned — never an invented name. */
  owner: string;
  status: InitiativeStatus;
  citation?: string;
  milestones: PlanMilestone[];
  kpi: PlanKpi;
  dependencies: string[];
  risks: string[];
}

export interface ActionPlan {
  language: ProblemLanguage;
  objective: string;
  firstWeek: string[];
  initiatives: PlanInitiative[];
}

export interface PlanCheckIn {
  id: string;
  initiativeId: string;
  at: number;
  kpiValue: string;
  note: string;
}

export interface ActionPlanData {
  plan: ActionPlan;
  generatedAt: number;
  editedAt?: number;
  /** Fingerprint of the recommendation the plan was based on. */
  basedOn: string;
  checkIns: PlanCheckIn[];
}

export const PLACEHOLDER = "___";
const HORIZONS: MilestoneHorizon[] = [30, 60, 90];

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
  return /^\[S\d+\]$/.test(raw) ? raw : undefined;
}

function cleanLevel(value: unknown): PlanLevel {
  return value === "high" || value === "low" ? value : "medium";
}

function cleanStatus(value: unknown): InitiativeStatus {
  return value === "in_progress" || value === "done" || value === "blocked"
    ? value
    : "not_started";
}

function cleanMilestones(value: unknown): PlanMilestone[] {
  const byHorizon = new Map<MilestoneHorizon, PlanMilestone>();
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === "string") continue;
      if (typeof entry !== "object" || entry === null) continue;
      const e = entry as Record<string, unknown>;
      const horizon = HORIZONS.includes(e.horizon as MilestoneHorizon)
        ? (e.horizon as MilestoneHorizon)
        : null;
      if (!horizon || byHorizon.has(horizon)) continue;
      byHorizon.set(horizon, {
        horizon,
        text: cleanString(e.text, 500) || PLACEHOLDER,
        done: e.done === true,
      });
    }
  }
  // Every initiative carries the full 30/60/90 spine; missing
  // horizons become visible placeholders, never invented content.
  return HORIZONS.map(
    horizon =>
      byHorizon.get(horizon) ?? { horizon, text: PLACEHOLDER, done: false },
  );
}

function cleanKpi(value: unknown): PlanKpi {
  const k =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  return {
    metric: cleanString(k.metric, 300) || PLACEHOLDER,
    baseline: cleanString(k.baseline, 200) || PLACEHOLDER,
    target: cleanString(k.target, 200) || PLACEHOLDER,
    cadence: cleanString(k.cadence, 100) || "weekly",
  };
}

/** Impact first, effort as tie-breaker: quick wins surface early. */
export function priorityScore(initiative: {
  impact: PlanLevel;
  effort: PlanLevel;
}): number {
  const impact = { high: 3, medium: 2, low: 1 }[initiative.impact];
  const effort = { high: 3, medium: 2, low: 1 }[initiative.effort];
  return impact * 10 - effort;
}

function cleanInitiatives(value: unknown): PlanInitiative[] {
  if (!Array.isArray(value)) return [];
  const out: PlanInitiative[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const title = cleanString(e.title, 300);
    if (!title) continue;
    const citation = cleanCitation(e.citation);
    out.push({
      id: cleanString(e.id, 40) || `init-${out.length + 1}`,
      title,
      why: cleanString(e.why, 600),
      impact: cleanLevel(e.impact),
      effort: cleanLevel(e.effort),
      owner: cleanString(e.owner, 200) || PLACEHOLDER,
      status: cleanStatus(e.status),
      ...(citation ? { citation } : {}),
      milestones: cleanMilestones(e.milestones),
      kpi: cleanKpi(e.kpi),
      dependencies: cleanList(e.dependencies, 6),
      risks: cleanList(e.risks, 6),
    });
    if (out.length >= 8) break;
  }
  return out
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        priorityScore(b.item) - priorityScore(a.item) || a.index - b.index,
    )
    .map(({ item }) => item);
}

/**
 * Validate/normalise an AI-generated or user-edited plan.
 * Throws with a plain message when the core is missing.
 */
export function parseActionPlan(
  raw: unknown,
  fallbackLanguage: ProblemLanguage = "en",
): ActionPlan {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Action plan is not an object.");
  }
  const r = raw as Record<string, unknown>;
  const plan: ActionPlan = {
    language:
      r.language === "fr" || r.language === "en"
        ? r.language
        : fallbackLanguage,
    objective: cleanString(r.objective, 900),
    firstWeek: cleanList(r.firstWeek, 7),
    initiatives: cleanInitiatives(r.initiatives),
  };
  if (!plan.objective) {
    throw new Error("Action plan is missing the 90-day objective.");
  }
  if (plan.initiatives.length === 0) {
    throw new Error("Action plan is missing initiatives.");
  }
  if (plan.firstWeek.length === 0) {
    throw new Error("Action plan is missing first-week actions.");
  }
  return plan;
}

function cleanCheckIns(value: unknown): PlanCheckIn[] {
  if (!Array.isArray(value)) return [];
  const out: PlanCheckIn[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const initiativeId = cleanString(e.initiativeId, 40);
    const kpiValue = cleanString(e.kpiValue, 300);
    const note = cleanString(e.note, 800);
    if (!initiativeId || (!kpiValue && !note)) continue;
    out.push({
      id: cleanString(e.id, 60) || `check-${out.length + 1}`,
      initiativeId,
      at: typeof e.at === "number" ? e.at : 0,
      kpiValue,
      note,
    });
    if (out.length >= 200) break;
  }
  return out.sort((a, b) => b.at - a.at);
}

export function parseActionPlanData(
  raw?: string | null,
): ActionPlanData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      plan: parseActionPlan(parsed.plan),
      generatedAt:
        typeof parsed.generatedAt === "number" ? parsed.generatedAt : 0,
      editedAt:
        typeof parsed.editedAt === "number" ? parsed.editedAt : undefined,
      basedOn: typeof parsed.basedOn === "string" ? parsed.basedOn : "",
      checkIns: cleanCheckIns(parsed.checkIns),
    };
  } catch {
    return null;
  }
}

/**
 * Append a weekly check-in. Pure: returns the new list, newest
 * first. A check-in needs a KPI value or a note.
 */
export function addCheckIn(
  checkIns: PlanCheckIn[],
  entry: { initiativeId: string; kpiValue: string; note: string },
  at: number,
): PlanCheckIn[] {
  const kpiValue = entry.kpiValue.trim().slice(0, 300);
  const note = entry.note.trim().slice(0, 800);
  if (!entry.initiativeId || (!kpiValue && !note)) {
    throw new Error("A check-in needs a KPI value or a note.");
  }
  return [
    {
      id: `check-${at}-${checkIns.length + 1}`,
      initiativeId: entry.initiativeId,
      at,
      kpiValue,
      note,
    },
    ...checkIns,
  ].slice(0, 200);
}

export function latestCheckIn(
  checkIns: PlanCheckIn[],
  initiativeId: string,
): PlanCheckIn | null {
  return checkIns.find(c => c.initiativeId === initiativeId) ?? null;
}

/** Earliest unfinished milestone, for dashboard surfacing. */
export function nextMilestone(
  plan: ActionPlan,
): { initiative: PlanInitiative; milestone: PlanMilestone } | null {
  for (const horizon of HORIZONS) {
    for (const initiative of plan.initiatives) {
      if (initiative.status === "done") continue;
      const milestone = initiative.milestones.find(m => m.horizon === horizon);
      if (milestone && !milestone.done) return { initiative, milestone };
    }
  }
  return null;
}

export function planProgress(plan: ActionPlan): {
  initiativesDone: number;
  initiativesTotal: number;
  milestonesDone: number;
  milestonesTotal: number;
} {
  let milestonesDone = 0;
  let milestonesTotal = 0;
  for (const initiative of plan.initiatives) {
    for (const milestone of initiative.milestones) {
      milestonesTotal += 1;
      if (milestone.done) milestonesDone += 1;
    }
  }
  return {
    initiativesDone: plan.initiatives.filter(i => i.status === "done").length,
    initiativesTotal: plan.initiatives.length,
    milestonesDone,
    milestonesTotal,
  };
}

/**
 * Fingerprint of the recommendation a plan executes. Own hash
 * (includes memo + partner review) so sprint-14 review staleness
 * is untouched. Change detection, not security.
 */
export function fingerprintPlan(parts: {
  problemData?: string | null;
  synthesisData?: string | null;
  analysisData?: string | null;
  communicationData?: string | null;
  memoData?: string | null;
  reviewData?: string | null;
}): string {
  const joined = [
    parts.problemData ?? "",
    parts.synthesisData ?? "",
    parts.analysisData ?? "",
    parts.communicationData ?? "",
    parts.memoData ?? "",
    parts.reviewData ?? "",
  ].join("\u0000");
  let hash = 5381;
  for (let i = 0; i < joined.length; i++) {
    hash = ((hash << 5) + hash + joined.charCodeAt(i)) >>> 0;
  }
  return `${joined.length}:${hash.toString(36)}`;
}

export function isPlanStale(
  data: ActionPlanData | null,
  currentFingerprint: string,
): boolean {
  if (!data) return false;
  return data.basedOn !== "" && data.basedOn !== currentFingerprint;
}

export const PLAN_LABELS = {
  fr: {
    title: "Plan d'action 90 jours + KPI",
    intro:
      "La recommandation ne vaut que par l'exécution : initiatives priorisées, jalons à 30/60/90 jours, un KPI par initiative et un point hebdomadaire.",
    generate: "Générer le plan 90 jours",
    regenerate: "Régénérer le plan",
    generating: "Construction du plan d'exécution…",
    needWork:
      "Terminez d'abord la synthèse, les slides ou le mémo — le plan exécute une recommandation existante.",
    stale:
      "La recommandation a changé depuis ce plan — régénérez-le avant de piloter dessus.",
    objective: "Objectif à 90 jours",
    firstWeek: "Première semaine (actions immédiates)",
    initiatives: "Initiatives (par priorité impact/effort)",
    owner: "Responsable",
    status: "Statut",
    statuses: {
      not_started: "Pas commencé",
      in_progress: "En cours",
      done: "Terminé",
      blocked: "Bloqué",
    },
    impact: "Impact",
    effort: "Effort",
    levels: { high: "Élevé", medium: "Moyen", low: "Faible" },
    why: "Pourquoi",
    milestone: "Jalon",
    days: "jours",
    kpi: "KPI",
    kpiMetric: "Métrique",
    kpiBaseline: "Point de départ",
    kpiTarget: "Cible à 90 jours",
    kpiCadence: "Rythme de suivi",
    dependencies: "Dépendances",
    risks: "Risques",
    checkIn: "Point hebdomadaire",
    checkInValue: "Valeur du KPI cette semaine",
    checkInNote: "Note (avancement, blocage…)",
    checkInAdd: "Enregistrer le point",
    checkInHistory: "Historique des points",
    noCheckIns: "Aucun point enregistré pour l'instant.",
    save: "Enregistrer les modifications",
    saved: "Enregistré ✓",
    copyMarkdown: "Copier en markdown",
    copied: "Copié ✓",
    print: "Imprimer / PDF",
    editHint:
      "Modifiez librement : assignez un responsable, remplissez les points de départ et cibles réels (___ = à compléter), cochez les jalons et faites le point KPI chaque semaine.",
    nextMilestone: "Prochain jalon",
    progress: "avancement",
  },
  en: {
    title: "90-day action plan + KPI tracking",
    intro:
      "A recommendation is only worth its execution: prioritised initiatives, 30/60/90-day milestones, one KPI per initiative and a weekly check-in.",
    generate: "Generate the 90-day plan",
    regenerate: "Regenerate plan",
    generating: "Building the execution plan…",
    needWork:
      "Complete the synthesis, slides or memo first — the plan executes an existing recommendation.",
    stale:
      "The recommendation changed since this plan — regenerate it before steering on it.",
    objective: "90-day objective",
    firstWeek: "First week (immediate actions)",
    initiatives: "Initiatives (by impact/effort priority)",
    owner: "Owner",
    status: "Status",
    statuses: {
      not_started: "Not started",
      in_progress: "In progress",
      done: "Done",
      blocked: "Blocked",
    },
    impact: "Impact",
    effort: "Effort",
    levels: { high: "High", medium: "Medium", low: "Low" },
    why: "Why",
    milestone: "Milestone",
    days: "days",
    kpi: "KPI",
    kpiMetric: "Metric",
    kpiBaseline: "Baseline",
    kpiTarget: "90-day target",
    kpiCadence: "Check cadence",
    dependencies: "Dependencies",
    risks: "Risks",
    checkIn: "Weekly check-in",
    checkInValue: "KPI value this week",
    checkInNote: "Note (progress, blocker…)",
    checkInAdd: "Save check-in",
    checkInHistory: "Check-in history",
    noCheckIns: "No check-ins recorded yet.",
    save: "Save changes",
    saved: "Saved ✓",
    copyMarkdown: "Copy as markdown",
    copied: "Copied ✓",
    print: "Print / PDF",
    editHint:
      "Edit freely: assign an owner, fill in real baselines and targets (___ = to complete), tick milestones and check the KPI every week.",
    nextMilestone: "Next milestone",
    progress: "progress",
  },
} as const;

export function renderPlanMarkdown(
  data: ActionPlanData,
  company?: string,
): string {
  const { plan, checkIns } = data;
  const L = PLAN_LABELS[plan.language];
  const lines: string[] = [
    `# ${L.title}${company ? ` — ${company}` : ""}`,
    "",
    `## ${L.objective}`,
    plan.objective,
    "",
    `## ${L.firstWeek}`,
    ...plan.firstWeek.map(action => `- [ ] ${action}`),
    "",
    `## ${L.initiatives}`,
  ];
  for (const initiative of plan.initiatives) {
    lines.push(
      "",
      `### ${initiative.title}${initiative.citation ? ` ${initiative.citation}` : ""}`,
      `- ${L.status}: ${L.statuses[initiative.status]} · ${L.owner}: ${initiative.owner} · ${L.impact}: ${L.levels[initiative.impact]} · ${L.effort}: ${L.levels[initiative.effort]}`,
    );
    if (initiative.why) lines.push(`- ${L.why}: ${initiative.why}`);
    for (const milestone of initiative.milestones) {
      lines.push(
        `- [${milestone.done ? "x" : " "}] ${L.milestone} ${milestone.horizon} ${L.days}: ${milestone.text}`,
      );
    }
    lines.push(
      `- ${L.kpi}: ${initiative.kpi.metric} — ${L.kpiBaseline}: ${initiative.kpi.baseline} → ${L.kpiTarget}: ${initiative.kpi.target} (${initiative.kpi.cadence})`,
    );
    if (initiative.dependencies.length > 0) {
      lines.push(`- ${L.dependencies}: ${initiative.dependencies.join("; ")}`);
    }
    if (initiative.risks.length > 0) {
      lines.push(`- ${L.risks}: ${initiative.risks.join("; ")}`);
    }
    const history = checkIns.filter(c => c.initiativeId === initiative.id);
    if (history.length > 0) {
      lines.push(`- ${L.checkInHistory}:`);
      for (const entry of history) {
        const date = entry.at
          ? new Date(entry.at).toISOString().slice(0, 10)
          : PLACEHOLDER;
        lines.push(
          `  - ${date}: ${entry.kpiValue || PLACEHOLDER}${entry.note ? ` — ${entry.note}` : ""}`,
        );
      }
    }
  }
  return `${lines.join("\n")}\n`;
}
