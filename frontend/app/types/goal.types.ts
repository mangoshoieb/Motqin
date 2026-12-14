import { TaskPriority } from "./planner.types";

export type GoalSource = "systematic" | "regular";

export interface Goal {
  id: string;
  title: string;
  source: GoalSource;

  subjectId?: number;
  subjectName?: string;
  lessonId?: number;
  lessonName?: string;

  // The user's own goal this item contributes to (GET /users/goals). Sent to
  // the study-plan APIs as `goalCategoryId`.
  goalCategoryId: number | null;
  goalCategoryTitle?: string;

  // Free-form guidance for the AI planner, sent as `userNotes`.
  notes: string;

  estimatedHours: number;
  // "Split into N days" (1–7): sent as `splitDays`; the server makes the parts.
  breakdownCount: number;
  priority: TaskPriority;
  rolloverToNextWeek: boolean;

  // false: the tasks planned from it don't count in performance.
  countsInPerformance?: boolean;
}
