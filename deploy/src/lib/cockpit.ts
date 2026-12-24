/**
 * Dashboard cockpit (sprint 19) — pure helpers.
 *
 * Turns the engagement list the dashboard already loads into a
 * cockpit: 90-day plans with a KPI check-in due, engagements
 * waiting on a decision/checkpoint, and recent activity ordered
 * by last real activity (check-ins, plan/review edits), not just
 * creation date. No new queries, no logic changes.
 */
import {
  type ActionPlanData,
  latestCheckIn,
  parseActionPlanData,
} from "../../convex/actionPlan";
import { parsePartnerReviewData } from "../../convex/partnerReview";
import {
  isCommitteeOverdue,
  nextCommitteeAt,
  openDecisions,
  parseSteeringData,
} from "../../convex/steering";

export const CHECK_IN_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

export interface CockpitEngagement {
  _id: string;
  company: string;
  stage: string;
  progress: number;
  archived?: boolean;
  _creationTime: number;
  gatesApproved?: string | null;
  scopingData?: string | null;
  hypothesisData?: string | null;
  synthesisData?: string | null;
  communicationData?: string | null;
  reviewData?: string | null;
  planData?: string | null;
  committeeData?: string | null;
}

export interface CheckInDue {
  /** Initiatives (not done) whose weekly KPI check-in is due. */
  dueCount: number;
  /** Days since the oldest due initiative was last checked in. */
  oldestDays: number;
  /** When the next check-in falls due, if none is due yet. */
  nextDueAt: number | null;
}

/** Weekly KPI check-in status for one plan. */
export function checkInDue(data: ActionPlanData, now: number): CheckInDue {
  let dueCount = 0;
  let oldestDays = 0;
  let nextDueAt: number | null = null;
  for (const initiative of data.plan.initiatives) {
    if (initiative.status === "done") continue;
    const last = latestCheckIn(data.checkIns, initiative.id);
    const since = last ? last.at : data.generatedAt;
    if (!since) continue;
    const dueAt = since + CHECK_IN_INTERVAL_MS;
    if (now >= dueAt) {
      dueCount += 1;
      oldestDays = Math.max(
        oldestDays,
        Math.floor((now - since) / (24 * 60 * 60 * 1000)),
      );
    } else if (nextDueAt === null || dueAt < nextDueAt) {
      nextDueAt = dueAt;
    }
  }
  return { dueCount, oldestDays, nextDueAt };
}

export type DecisionReason =
  | "review_not_ready"
  | "review_fixes"
  | "checkpoint"
  | "blocked"
  | "committee_overdue"
  | "open_decisions";

export interface CommitteeInfo {
  nextAt: number | null;
  overdue: boolean;
  openCount: number;
}

/** Steering committee state for dashboard surfacing (sprint 20). */
export function committeeInfo(
  eng: CockpitEngagement,
  now: number,
): CommitteeInfo {
  const data = parseSteeringData(eng.committeeData);
  return {
    nextAt: nextCommitteeAt(data),
    overdue: isCommitteeOverdue(data, now),
    openCount: openDecisions(data).length,
  };
}

const STAGE_GATE: Record<
  string,
  { gate: string; field: keyof CockpitEngagement }
> = {
  scoping: { gate: "G1", field: "scopingData" },
  hypothesis: { gate: "G3", field: "hypothesisData" },
  synthesis: { gate: "G4", field: "synthesisData" },
  communication: { gate: "G5", field: "communicationData" },
};

function approvedGates(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((g): g is string => typeof g === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Why an engagement is waiting on the user, most urgent first.
 * Empty array = nothing needs a decision right now.
 */
export function decisionReasons(eng: CockpitEngagement): DecisionReason[] {
  if (eng.archived) return [];
  const reasons: DecisionReason[] = [];
  const review = parsePartnerReviewData(eng.reviewData);
  if (review) {
    const openFixes = review.review.fixes.filter(
      f => f.status === "open",
    ).length;
    if (review.review.verdict === "not_ready") reasons.push("review_not_ready");
    else if (review.review.verdict === "ready_with_fixes" && openFixes > 0)
      reasons.push("review_fixes");
  }
  const plan = parseActionPlanData(eng.planData);
  if (plan?.plan.initiatives.some(i => i.status === "blocked"))
    reasons.push("blocked");
  const committee = committeeInfo(eng, Date.now());
  if (committee.overdue) reasons.push("committee_overdue");
  else if (committee.openCount > 0) reasons.push("open_decisions");
  const stageGate = STAGE_GATE[eng.stage];
  if (
    stageGate &&
    eng[stageGate.field] &&
    !approvedGates(eng.gatesApproved).includes(stageGate.gate)
  ) {
    reasons.push("checkpoint");
  }
  return reasons;
}

/** Last real activity: creation, plan/review generation or edit, check-ins. */
export function lastActivityAt(eng: CockpitEngagement): number {
  let latest = eng._creationTime;
  const plan = parseActionPlanData(eng.planData);
  if (plan) {
    latest = Math.max(latest, plan.generatedAt, plan.editedAt ?? 0);
    for (const checkIn of plan.checkIns) latest = Math.max(latest, checkIn.at);
  }
  const review = parsePartnerReviewData(eng.reviewData);
  if (review) {
    latest = Math.max(latest, review.generatedAt, review.editedAt ?? 0);
  }
  const committee = parseSteeringData(eng.committeeData);
  if (committee) {
    latest = Math.max(latest, committee.editedAt ?? 0);
    for (const record of committee.history) {
      latest = Math.max(latest, record.at);
    }
  }
  return latest;
}

export function byRecentActivity<T extends CockpitEngagement>(
  engagements: T[],
): T[] {
  return [...engagements].sort((a, b) => lastActivityAt(b) - lastActivityAt(a));
}
