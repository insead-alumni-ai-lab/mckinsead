/**
 * Scheduled jobs (sprint 22).
 *
 * Daily KPI / steering-committee reminder emails. The action
 * itself checks provider configuration, due state, opt-out and
 * per-day dedupe, so this stays a thin schedule.
 */
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// 07:00 UTC daily — morning in Europe, before the workday.
crons.daily(
  "kpi reminders",
  { hourUTC: 7, minuteUTC: 0 },
  internal.emailActions.sendDueReminders,
  {},
);

export default crons;
