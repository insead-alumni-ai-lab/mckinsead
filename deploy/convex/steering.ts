/**
 * Steering committee pack (sprint 20) — pure logic.
 *
 * The weekly steering ritual on top of the 90-day plan: a pre-read
 * built deterministically from real engagement data (KPI check-ins,
 * milestones, blocked initiatives, partner-review gaps, memo
 * decision), an editable agenda, a decision log, and a committee
 * history with pre-read snapshots. An optional AI summary sits on
 * top (steeringAi.ts) — the numbers always come from the data,
 * never from the model.
 *
 * Pure (no Convex/LLM imports) so it is unit-testable and shared
 * by the server action, the engagement panel and the dashboard.
 */
import {
  type ActionPlanData,
  latestCheckIn,
  PLAN_LABELS,
  planProgress,
} from "./actionPlan";
import type { DecisionMemo } from "./memo";
import type { PartnerReview } from "./partnerReview";
import type { ProblemLanguage } from "./problem";

export type DecisionStatus = "open" | "decided" | "done";

export interface SteeringDecision {
  id: string;
  text: string;
  /** "___" until assigned — never an invented name. */
  owner: string;
  /** ISO date (YYYY-MM-DD) or "___" until set. */
  date: string;
  status: DecisionStatus;
  createdAt: number;
}

export interface CommitteeRecord {
  id: string;
  /** When the committee was held. */
  at: number;
  /** Markdown pre-read exactly as shared for that committee. */
  preRead: string;
  agenda: string[];
  /** Decisions as they stood at that committee. */
  decisions: SteeringDecision[];
}

export interface SteeringData {
  language: ProblemLanguage;
  /** Next scheduled committee (epoch ms), if set. */
  nextCommitteeAt?: number;
  agenda: string[];
  decisions: SteeringDecision[];
  history: CommitteeRecord[];
  /** Optional AI-written summary of the pre-read (steeringAi.ts). */
  summary?: string;
  summaryAt?: number;
  editedAt?: number;
}

export const PLACEHOLDER = "___";
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function cleanString(value: unknown, max = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanList(value: unknown, maxItems = 12): string[] {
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

function cleanStatus(value: unknown): DecisionStatus {
  return value === "decided" || value === "done" ? value : "open";
}

function cleanDate(value: unknown): string {
  const raw = cleanString(value, 40);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : PLACEHOLDER;
}

function cleanDecisions(value: unknown): SteeringDecision[] {
  if (!Array.isArray(value)) return [];
  const out: SteeringDecision[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const text = cleanString(e.text, 500);
    if (!text) continue;
    out.push({
      id: cleanString(e.id, 60) || `decision-${out.length + 1}`,
      text,
      owner: cleanString(e.owner, 200) || PLACEHOLDER,
      date: cleanDate(e.date),
      status: cleanStatus(e.status),
      createdAt: typeof e.createdAt === "number" ? e.createdAt : 0,
    });
    if (out.length >= 50) break;
  }
  return out;
}

function cleanHistory(value: unknown): CommitteeRecord[] {
  if (!Array.isArray(value)) return [];
  const out: CommitteeRecord[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const at = typeof e.at === "number" ? e.at : 0;
    if (!at) continue;
    out.push({
      id: cleanString(e.id, 60) || `committee-${at}`,
      at,
      preRead: cleanString(e.preRead, 20000),
      agenda: cleanList(e.agenda),
      decisions: cleanDecisions(e.decisions),
    });
    if (out.length >= 52) break;
  }
  return out.sort((a, b) => b.at - a.at);
}

export function parseSteeringData(raw?: string | null): SteeringData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const summary = cleanString(parsed.summary, 4000);
    return {
      language: parsed.language === "fr" ? "fr" : "en",
      nextCommitteeAt:
        typeof parsed.nextCommitteeAt === "number" && parsed.nextCommitteeAt > 0
          ? parsed.nextCommitteeAt
          : undefined,
      agenda: cleanList(parsed.agenda),
      decisions: cleanDecisions(parsed.decisions),
      history: cleanHistory(parsed.history),
      ...(summary ? { summary } : {}),
      summaryAt:
        typeof parsed.summaryAt === "number" ? parsed.summaryAt : undefined,
      editedAt:
        typeof parsed.editedAt === "number" ? parsed.editedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function emptySteeringData(language: ProblemLanguage): SteeringData {
  return { language, agenda: [], decisions: [], history: [] };
}

export function addDecision(
  decisions: SteeringDecision[],
  text: string,
  at: number,
): SteeringDecision[] {
  const clean = text.trim().slice(0, 500);
  if (!clean) throw new Error("A decision needs a text.");
  return [
    ...decisions,
    {
      id: `decision-${at}-${decisions.length + 1}`,
      text: clean,
      owner: PLACEHOLDER,
      date: PLACEHOLDER,
      status: "open" as DecisionStatus,
      createdAt: at,
    },
  ].slice(0, 50);
}

export function openDecisions(data: SteeringData | null): SteeringDecision[] {
  return (data?.decisions ?? []).filter(d => d.status === "open");
}

/** Last committee held, or null before the first one. */
export function lastCommitteeAt(data: SteeringData | null): number | null {
  return data?.history[0]?.at ?? null;
}

/**
 * Next committee: the scheduled date when set, otherwise one week
 * after the last committee held (the weekly ritual), otherwise
 * null — the user schedules the first one.
 */
export function nextCommitteeAt(data: SteeringData | null): number | null {
  if (!data) return null;
  if (data.nextCommitteeAt) return data.nextCommitteeAt;
  const last = lastCommitteeAt(data);
  return last ? last + WEEK_MS : null;
}

export function isCommitteeOverdue(
  data: SteeringData | null,
  now: number,
): boolean {
  const next = nextCommitteeAt(data);
  return next !== null && now > next;
}

/**
 * Record a held committee: snapshot the pre-read and decisions,
 * schedule the next one a week later. Pure.
 */
export function recordCommittee(
  data: SteeringData,
  preRead: string,
  at: number,
): SteeringData {
  const record: CommitteeRecord = {
    id: `committee-${at}`,
    at,
    preRead: preRead.slice(0, 20000),
    agenda: [...data.agenda],
    decisions: data.decisions.map(d => ({ ...d })),
  };
  return {
    ...data,
    history: [record, ...data.history].slice(0, 52),
    nextCommitteeAt: at + WEEK_MS,
    editedAt: at,
  };
}

// ─── Deterministic pre-read ─────────────────────────────────────

export interface KpiRow {
  initiative: string;
  metric: string;
  baseline: string;
  latest: string;
  latestAt: number | null;
  target: string;
  status: string;
}

export interface PreRead {
  language: ProblemLanguage;
  objective: string;
  /** Check-ins recorded since the last committee (or plan start). */
  progressSince: {
    initiative: string;
    at: number;
    value: string;
    note: string;
  }[];
  milestonesDone: number;
  milestonesTotal: number;
  initiativesDone: number;
  initiativesTotal: number;
  kpiRows: KpiRow[];
  blocked: {
    title: string;
    owner: string;
    risks: string[];
    dependencies: string[];
  }[];
  /** Open decision-log entries + review gaps/fixes + memo decision. */
  decisionsNeeded: string[];
  sinceAt: number | null;
}

/**
 * Build the pre-read from real data only. Every figure traces to a
 * check-in, a milestone tick or a stored document — nothing is
 * estimated or invented here.
 */
export function buildPreRead(input: {
  planData: ActionPlanData;
  steering: SteeringData | null;
  review?: PartnerReview | null;
  memo?: DecisionMemo | null;
}): PreRead {
  const { planData, steering, review, memo } = input;
  const { plan, checkIns } = planData;
  const sinceAt = lastCommitteeAt(steering) ?? planData.generatedAt ?? null;
  const titleById = new Map(plan.initiatives.map(i => [i.id, i.title]));

  const progressSince = checkIns
    .filter(c => sinceAt === null || c.at > sinceAt)
    .map(c => ({
      initiative: titleById.get(c.initiativeId) ?? c.initiativeId,
      at: c.at,
      value: c.kpiValue,
      note: c.note,
    }))
    .sort((a, b) => b.at - a.at);

  const progress = planProgress(plan);
  const kpiRows: KpiRow[] = plan.initiatives.map(initiative => {
    const latest = latestCheckIn(checkIns, initiative.id);
    return {
      initiative: initiative.title,
      metric: initiative.kpi.metric,
      baseline: initiative.kpi.baseline,
      latest: latest?.kpiValue || PLACEHOLDER,
      latestAt: latest?.at ?? null,
      target: initiative.kpi.target,
      status: initiative.status,
    };
  });

  const blocked = plan.initiatives
    .filter(i => i.status === "blocked")
    .map(i => ({
      title: i.title,
      owner: i.owner,
      risks: i.risks,
      dependencies: i.dependencies,
    }));

  const decisionsNeeded: string[] = [];
  for (const decision of openDecisions(steering)) {
    decisionsNeeded.push(decision.text);
  }
  if (memo?.decisionNeeded) decisionsNeeded.push(memo.decisionNeeded);
  if (review) {
    for (const gap of review.evidenceGaps) decisionsNeeded.push(gap);
    for (const fix of review.fixes) {
      if (fix.status === "open") decisionsNeeded.push(fix.text);
    }
  }

  return {
    language: plan.language,
    objective: plan.objective,
    progressSince,
    milestonesDone: progress.milestonesDone,
    milestonesTotal: progress.milestonesTotal,
    initiativesDone: progress.initiativesDone,
    initiativesTotal: progress.initiativesTotal,
    kpiRows,
    blocked,
    decisionsNeeded: [...new Set(decisionsNeeded)].slice(0, 12),
    sinceAt,
  };
}

/** Default agenda from what actually needs the committee. */
export function defaultAgenda(
  preRead: PreRead,
  language: ProblemLanguage,
): string[] {
  const L = STEERING_LABELS[language];
  const agenda: string[] = [L.agendaProgress, L.agendaKpis];
  if (preRead.blocked.length > 0) agenda.push(L.agendaBlocked);
  if (preRead.decisionsNeeded.length > 0) agenda.push(L.agendaDecisions);
  agenda.push(L.agendaNextWeek);
  return agenda;
}

export const STEERING_LABELS = {
  fr: {
    title: "Comité de pilotage hebdomadaire",
    preReadTitle: "Pré-read du comité de pilotage",
    objective: "Objectif à 90 jours",
    summary: "Synthèse",
    progressSince: "Avancement depuis le dernier comité",
    progressSinceStart: "Avancement depuis le lancement du plan",
    noProgress:
      "Aucun point KPI enregistré sur la période — à faire avant le comité.",
    milestones: "jalons",
    initiatives: "initiatives terminées",
    kpiTable: "KPI vs cible",
    kpiInitiative: "Initiative",
    kpiMetric: "Métrique",
    kpiBaseline: "Départ",
    kpiLatest: "Dernier point",
    kpiTarget: "Cible 90 j",
    kpiStatus: "Statut",
    blocked: "Bloqué — aide demandée",
    noBlocked: "Rien de bloqué.",
    decisionsNeeded: "Décisions demandées au comité",
    noDecisionsNeeded: "Aucune décision en attente.",
    agenda: "Ordre du jour",
    decisionLog: "Journal de décisions",
    decision: "Décision",
    owner: "Responsable",
    date: "Date",
    status: "Statut",
    statuses: { open: "Ouverte", decided: "Décidée", done: "Faite" },
    agendaProgress: "Avancement depuis le dernier comité",
    agendaKpis: "KPI vs cible : écarts et causes",
    agendaBlocked: "Points bloqués : qui débloque quoi",
    agendaDecisions: "Décisions à prendre",
    agendaNextWeek: "Priorités de la semaine prochaine",
  },
  en: {
    title: "Weekly steering committee",
    preReadTitle: "Steering committee pre-read",
    objective: "90-day objective",
    summary: "Summary",
    progressSince: "Progress since the last committee",
    progressSinceStart: "Progress since the plan started",
    noProgress:
      "No KPI check-in recorded in the period — do it before the committee.",
    milestones: "milestones",
    initiatives: "initiatives done",
    kpiTable: "KPIs vs target",
    kpiInitiative: "Initiative",
    kpiMetric: "Metric",
    kpiBaseline: "Baseline",
    kpiLatest: "Latest",
    kpiTarget: "90-day target",
    kpiStatus: "Status",
    blocked: "Blocked — help needed",
    noBlocked: "Nothing blocked.",
    decisionsNeeded: "Decisions needed from the committee",
    noDecisionsNeeded: "No decision waiting.",
    agenda: "Agenda",
    decisionLog: "Decision log",
    decision: "Decision",
    owner: "Owner",
    date: "Date",
    status: "Status",
    statuses: { open: "Open", decided: "Decided", done: "Done" },
    agendaProgress: "Progress since the last committee",
    agendaKpis: "KPIs vs target: gaps and causes",
    agendaBlocked: "Blocked items: who unblocks what",
    agendaDecisions: "Decisions to take",
    agendaNextWeek: "Next week's priorities",
  },
} as const;

function isoDate(at: number | null): string {
  return at ? new Date(at).toISOString().slice(0, 10) : PLACEHOLDER;
}

const cell = (text: string) => text.replaceAll("|", "/").replaceAll("\n", " ");

/**
 * Render the full committee pack as markdown / email text:
 * pre-read + agenda + decision log. Deterministic from data; the
 * optional AI summary is inserted verbatim when present.
 */
export function renderSteeringMarkdown(input: {
  preRead: PreRead;
  steering: SteeringData;
  company?: string;
  at?: number;
}): string {
  const { preRead, steering, company } = input;
  const L = STEERING_LABELS[preRead.language];
  const P = PLAN_LABELS[preRead.language];
  const agenda =
    steering.agenda.length > 0
      ? steering.agenda
      : defaultAgenda(preRead, preRead.language);
  const lines: string[] = [
    `# ${L.preReadTitle}${company ? ` — ${company}` : ""}`,
    "",
    `${L.date}: ${isoDate(input.at ?? nextCommitteeAt(steering))}`,
    "",
    `## ${L.objective}`,
    preRead.objective,
  ];
  if (steering.summary) {
    lines.push("", `## ${L.summary}`, steering.summary);
  }
  lines.push(
    "",
    `## ${steering.history.length > 0 ? L.progressSince : L.progressSinceStart}`,
    `- ${preRead.milestonesDone}/${preRead.milestonesTotal} ${L.milestones} · ${preRead.initiativesDone}/${preRead.initiativesTotal} ${L.initiatives}`,
  );
  if (preRead.progressSince.length === 0) {
    lines.push(`- ${L.noProgress}`);
  } else {
    for (const entry of preRead.progressSince) {
      lines.push(
        `- ${isoDate(entry.at)} · ${entry.initiative}: ${entry.value || PLACEHOLDER}${entry.note ? ` — ${entry.note}` : ""}`,
      );
    }
  }
  lines.push(
    "",
    `## ${L.kpiTable}`,
    "",
    `| ${L.kpiInitiative} | ${L.kpiMetric} | ${L.kpiBaseline} | ${L.kpiLatest} | ${L.kpiTarget} | ${L.kpiStatus} |`,
    "|---|---|---|---|---|---|",
  );
  for (const row of preRead.kpiRows) {
    const status =
      P.statuses[row.status as keyof typeof P.statuses] ?? row.status;
    lines.push(
      `| ${cell(row.initiative)} | ${cell(row.metric)} | ${cell(row.baseline)} | ${cell(row.latest)}${row.latestAt ? ` (${isoDate(row.latestAt)})` : ""} | ${cell(row.target)} | ${cell(status)} |`,
    );
  }
  lines.push("", `## ${L.blocked}`);
  if (preRead.blocked.length === 0) {
    lines.push(`- ${L.noBlocked}`);
  } else {
    for (const item of preRead.blocked) {
      lines.push(`- ${item.title} (${L.owner}: ${item.owner})`);
      for (const risk of item.risks) lines.push(`  - ${risk}`);
      for (const dep of item.dependencies) lines.push(`  - ${dep}`);
    }
  }
  lines.push("", `## ${L.decisionsNeeded}`);
  if (preRead.decisionsNeeded.length === 0) {
    lines.push(`- ${L.noDecisionsNeeded}`);
  } else {
    for (const decision of preRead.decisionsNeeded) {
      lines.push(`- [ ] ${decision}`);
    }
  }
  lines.push("", `## ${L.agenda}`);
  agenda.forEach((item, index) => {
    lines.push(`${index + 1}. ${item}`);
  });
  lines.push("", `## ${L.decisionLog}`);
  if (steering.decisions.length === 0) {
    lines.push(`- ${L.noDecisionsNeeded}`);
  } else {
    lines.push(
      "",
      `| ${L.decision} | ${L.owner} | ${L.date} | ${L.status} |`,
      "|---|---|---|---|",
    );
    for (const decision of steering.decisions) {
      lines.push(
        `| ${cell(decision.text)} | ${cell(decision.owner)} | ${cell(decision.date)} | ${L.statuses[decision.status]} |`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}
