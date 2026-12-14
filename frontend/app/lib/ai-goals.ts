import type { Goal } from "@/app/types/goal.types";
import type { ToBePlannedPlanPayload } from "@/app/services/motqin";

// The server's limits for "Split into N days" (AiWeekPlan.CheckGoalMinutes).
export const MAX_SPLIT_DAYS = 7;
export const MAX_PART_MINUTES = 12 * 60;
// The server's session length when none is saved.
export const FALLBACK_SESSION_MINUTES = 25;

export type GoalSplitError = "fewerDays" | "moreDays";

// A goal's minutes against its split (same rule as the server and the app):
// split 1 → 1..720 minutes; split N → at least N focus sessions, at most N × 12 h.
export function checkGoalSplit(
  totalMinutes: number,
  splitDays: number,
  sessionMinutes: number,
): GoalSplitError | null {
  const days = Math.min(Math.max(Math.round(splitDays), 1), MAX_SPLIT_DAYS);
  const session = sessionMinutes > 0 ? sessionMinutes : FALLBACK_SESSION_MINUTES;
  if (days === 1) return totalMinutes > MAX_PART_MINUTES ? "moreDays" : null;
  if (totalMinutes < days * session) return "fewerDays";
  if (totalMinutes > days * MAX_PART_MINUTES) return "moreDays";
  return null;
}

const importanceFor = { low: "low", medium: "medium", high: "high" } as const;

// Each note line is its own note for the AI.
export const splitNotes = (notes: string) =>
  notes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// One item per goal: the server splits it into `splitDays` parts on
// consecutive days ("Part i of N") itself.
export function goalToPlanItem(goal: Goal): ToBePlannedPlanPayload {
  return {
    subjectId: goal.subjectId,
    lessonId: goal.lessonId,
    goalCategoryId: goal.goalCategoryId,
    importance: importanceFor[goal.priority],
    userNotes: splitNotes(goal.notes),
    countsInPerformance: goal.countsInPerformance ?? true,
    title: goal.title,
    durationInMinutes: Math.round(goal.estimatedHours * 60),
    splitDays: Math.min(Math.max(Math.round(goal.breakdownCount), 1), MAX_SPLIT_DAYS),
  };
}
