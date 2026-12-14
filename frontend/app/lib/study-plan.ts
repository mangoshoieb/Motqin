import {
  StudyPlanItem,
  StudyPlanItemStatus,
  StudySessionDto,
  StudySessionStatus,
} from "@/app/services/motqin";
import { ExecutionSession, ExecutionTask } from "@/app/types/execution-board.types";
import { PlannerDay, Task } from "@/app/types/planner.types";
import { elapsedSinceStart, parseServerDate, restoreSessionClock } from "@/app/lib/session-clock";
import { getWeekStart } from "@/app/lib/week-start.store";
import { tx } from "@/app/lib/i18n";

const completedStatus: number = StudyPlanItemStatus.Completed;

// goalCategoryId now points at one of the user's own goals (GET /users/goals),
// so it says nothing about the *kind* of work — only whether the plan is tied
// to a lesson does.
const categoryFor = (item: StudyPlanItem): Task["category"] =>
  item.lessonId ? "lesson" : "other";

// Backend priority is a focus slot: 1 = do first, 2 = next, 3 = then; 0 or
// anything else is an extra task.
const priorityFor = (priority: number): Task["priority"] => {
  if (priority === 1) return "high";
  if (priority === 2) return "medium";
  return "low";
};

// Priority is a focus slot, not a score: 1 = the one task to do first
// (three stars), 2 = next (two stars), 3 = then (one star). Anything else
// (0 / unset) is an extra task with no stars, listed after the three.
export const priorityRank = (priority?: number) =>
  priority && priority >= 1 && priority <= 3 ? priority : Number.MAX_SAFE_INTEGER;

export const sortByPriority = <T>(items: T[], priorityOf: (item: T) => number | undefined): T[] =>
  [...items].sort((a, b) => priorityRank(priorityOf(a)) - priorityRank(priorityOf(b)));

// Lowest free slot among 1..3 for a task joining a day, or 0 when all
// three are taken.
export const nextFreePriority = (taken: (number | undefined)[]) => {
  const used = new Set(taken);
  return [1, 2, 3].find((slot) => !used.has(slot)) ?? 0;
};

// Position is priority: the first three rows take slots 1, 2, 3 and the
// rest lose their stars.
export const priorityForPosition = (index: number) => (index < 3 ? index + 1 : 0);

export const studyPlanToPlannerTask = (item: StudyPlanItem): Task => ({
  id: String(item.id),
  title: item.title,
  completed: item.status === completedStatus,
  category: categoryFor(item),
  estimatedTimeMinutes: item.durationInMinutes,
  priority: priorityFor(item.priority),
  priorityValue: item.priority,
  source: item.toBePlanned ? "ai" : "manual",
});

export const studyPlanToExecutionTask = (item: StudyPlanItem): ExecutionTask => ({
  id: String(item.id),
  kind: "daily",
  title: item.title,
  goalCategoryId: item.goalCategoryId ?? undefined,
  priority: item.priority,
  date: item.date,
  estimatedMinutes: item.durationInMinutes,
  completed: item.status === completedStatus,
  notes: (item.userNotes ?? []).join("\n") || (item.systemNotes ?? []).join("\n"),
  noteList: item.userNotes ?? [],
  systemNotes: item.systemNotes ?? [],
  countsInPerformance: item.countsInPerformance ?? true,
});

const sessionStatus = (status: number): ExecutionSession["status"] => {
  if (status === StudySessionStatus.Completed) return "completed";
  // Logged after the fact — done as far as the board is concerned, and the
  // `manuallyCompleted` flag below is what tells the two apart.
  if (status === StudySessionStatus.ManuallyCompleted) return "completed";
  if (status === StudySessionStatus.InProgress) return "active";
  // Ended by the backend while the app was closed — waits for the user to
  // confirm it or delete it.
  if (status === StudySessionStatus.Missed) return "missed";
  return "idle";
};

// How far a running/paused session's clock has run. The server only tells
// us the status, so this comes from the local clock record, falling back to
// the server's startTime for a session this browser never saw run.
const elapsedSecondsFor = (session: StudySessionDto, status: ExecutionSession["status"]) => {
  const total = session.durationInMinutes * 60;
  if (status === "completed" || status === "missed") return total;
  if (status === "idle") return 0;

  const stored = restoreSessionClock(String(session.id), status === "active");
  const elapsed = stored ?? (status === "active" ? elapsedSinceStart(session.startTime) : null) ?? 0;
  return Math.min(elapsed, total);
};

export const studySessionToExecutionSession = (
  session: StudySessionDto,
  taskId: string,
  fallbackTitle: string,
): ExecutionSession => {
  const status = sessionStatus(session.status);
  const elapsedSeconds = elapsedSecondsFor(session, status);
  return {
    id: String(session.id),
    taskId,
    title: session.description || fallbackTitle,
    sessionDurationMinutes: session.durationInMinutes,
    actualMinutes: Math.floor(elapsedSeconds / 60),
    elapsedSeconds,
    notes: session.notes?.join("\n") ?? "",
    orderInPlan: session.orderInPlan ?? undefined,
    status,
    manuallyCompleted: session.status === StudySessionStatus.ManuallyCompleted,
    endTime: session.endTime ?? undefined,
    breakCompleted: session.isBreakCompleted ?? false,
    breakStartTime: session.breakStartTime ?? undefined,
  };
};

// A task's sessions in display order: by orderInPlan, with any unnumbered
// ones after the numbered ones, and the id as a stable tie-break.
export const sortSessionsByOrder = (sessions: ExecutionSession[]): ExecutionSession[] =>
  [...sessions].sort((a, b) => {
    const orderA = a.orderInPlan ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.orderInPlan ?? Number.MAX_SAFE_INTEGER;
    return orderA !== orderB ? orderA - orderB : Number(a.id) - Number(b.id);
  });

// The day's most recently finished session (by endTime; a session with none
// counts as the oldest) — the only one a break may follow. Undefined when
// nothing is finished yet.
export const lastCompletedSessionId = (sessions: ExecutionSession[]): string | undefined => {
  let latest: { id: string; endedAt: number } | undefined;
  for (const session of sessions) {
    if (session.status !== "completed") continue;
    const endedAt = parseServerDate(session.endTime) ?? Number.NEGATIVE_INFINITY;
    if (!latest || endedAt >= latest.endedAt) latest = { id: session.id, endedAt };
  }
  return latest?.id;
};

export const studyPlanSessions =(items: StudyPlanItem[]): ExecutionSession[] =>
  items.flatMap((item) =>
    item.studySessions.map((session) =>
      studySessionToExecutionSession(session, String(item.id), item.title),
    ),
  );

export const dateOnly = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;

// Weeks start on the student's chosen day (startOfWeek: 0 = Sunday … 6 =
// Saturday), read from the week-start store unless given. weekOffset counts
// weeks from the one holding today.
//
// A day is still identified by its weekday everywhere (dayIndex 1 = Sunday
// … 7 = Saturday — the execution board's URL, weekData): the start of the
// week only changes which dates a week holds and the order they're shown in.

const startOfWeekContaining = (date: Date, startOfWeek: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() - startOfWeek + 7) % 7));

export const currentWeekDates = (weekOffset = 0, startOfWeek = getWeekStart()) => {
  const first = startOfWeekContaining(new Date(), startOfWeek);
  first.setDate(first.getDate() + weekOffset * 7);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(first);
    date.setDate(first.getDate() + index);
    return dateOnly(date);
  });
};

// 1 = Sunday … 7 = Saturday, for a "yyyy-MM-dd" date.
export const weekdayIndexOf = (date: string) => new Date(`${date}T00:00:00`).getDay() + 1;

// The date of weekday `dayIndex` (1 = Sunday) in the week `weekOffset` away.
export const dateForDay = (dayIndex: number, weekOffset = 0, startOfWeek = getWeekStart()) =>
  currentWeekDates(weekOffset, startOfWeek).find((date) => weekdayIndexOf(date) === dayIndex);

// Where a date sits: its weekday and how many weeks it is from this one.
export const weekPositionOf = (date: Date, startOfWeek = getWeekStart()) => {
  const thisWeek = startOfWeekContaining(new Date(), startOfWeek);
  const itsWeek = startOfWeekContaining(date, startOfWeek);
  return {
    dayIndex: date.getDay() + 1,
    weekOffset: Math.round((itsWeek.getTime() - thisWeek.getTime()) / (7 * 24 * 60 * 60 * 1000)),
  };
};

export const formatPlannerDate = (date: string) => {
  const value = new Date(`${date}T00:00:00`);
  return `${String(value.getDate()).padStart(2, "0")}/${String(value.getMonth() + 1).padStart(2, "0")}`;
};

// Finished on the clock, or logged afterwards (ManuallyCompleted).
const isDoneSession = (session: { status: number }) =>
  session.status === StudySessionStatus.Completed || session.status === StudySessionStatus.ManuallyCompleted;

export const completedSessionMinutes = (items: StudyPlanItem[]) =>
  items.reduce(
    (sum, item) =>
      sum +
      item.studySessions
        // → logged sessions (ManuallyCompleted) count too, like the session count
        .filter(
          (session) =>
            session.status === StudySessionStatus.Completed ||
            session.status === StudySessionStatus.ManuallyCompleted,
        )
        .reduce((total, session) => total + session.durationInMinutes, 0),
    0,
  );

export const completedSessionHours = (items: StudyPlanItem[]) =>
  Math.round(completedSessionMinutes(items) / 6) / 10;

// "1س 5د", "2س", "45د" — the compact form the week board's hours badge uses.
export const formatShortDuration = (minutes: number) => {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const h = tx("س", "h"), m = tx("د", "m");
  if (hours === 0) return `${rest}${m}`;
  return rest === 0 ? `${hours}${h}` : `${hours}${h} ${rest}${m}`;
};

// How a day's studied hours compare with the user's daily limits (planner
// preferences). `future` for days that haven't come yet; `unknown` when
// the limits aren't available.
export type HoursStatus = "future" | "below" | "within" | "above" | "unknown";

export const hoursStatusFor = (
  hours: number,
  limits: { min: number; max: number } | null | undefined,
  isFuture: boolean,
): HoursStatus => {
  if (isFuture) return "future";
  if (!limits || limits.max <= 0) return "unknown";
  if (hours < limits.min) return "below";
  if (hours > limits.max) return "above";
  return "within";
};

export const applyStudyPlansToDay = (day: PlannerDay, items: StudyPlanItem[]): PlannerDay => {
  const tasks = sortByPriority(items.map(studyPlanToPlannerTask), (task) => task.priorityValue);
  return {
    ...day,
    date: formatPlannerDate(day.date),
    tasks,
    completedTasks: tasks.filter((task) => task.completed).length,
    totalTasks: tasks.length,
    // Hours actually studied: the day's completed focus sessions, to one
    // decimal — not the tasks' planned estimates.
    workingHours: completedSessionHours(items),
    workingMinutes: completedSessionMinutes(items),
    // Sessions actually finished — not every session planned in the tasks.
    focusSessions: items.reduce(
      (sum, item) =>
        sum + item.studySessions.filter(isDoneSession).length,
      0,
    ),
  };
};