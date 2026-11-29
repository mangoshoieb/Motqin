"use client";

import { useQuery } from "@tanstack/react-query";
import { weekData } from "@/app/data/days";
import { getPostponedTasks } from "@/app/data/postponedTasksStore";
import { StudyPlanDuration, studyPlansService } from "@/app/services/motqin";
import {
  dateForDay,
  studyPlanSessions,
  studyPlanToExecutionTask,
} from "@/app/lib/study-plan";
import { ExecutionDayDetail } from "@/app/types/execution-board.types";
import { PlannerDay } from "@/app/types/planner.types";
import { getWeekStart } from "@/app/lib/week-start.store";

export interface ExecutionBoardData {
  day: PlannerDay;
  detail: ExecutionDayDetail;
}

async function fetchExecutionBoard(
  dayIndex: number,
  weekOffset: number,
  startOfWeek: number,
): Promise<ExecutionBoardData | null> {
  const baseDay = weekData.find((d) => d.index === dayIndex);
  // dayIndex is the weekday (1 = Sunday); which date it falls on depends on
  // where the student's week starts.
  const date = dateForDay(dayIndex, weekOffset, startOfWeek);
  if (!baseDay || !date) return null;

  // CustomRange rather than Day: the board can show any day of this week
  // or next, not just today.
  const response = await studyPlansService.filter({
    duration: StudyPlanDuration.CustomRange,
    startDate: date,
    endDate: date,
  });
  const items = response.items.filter((item) => item.date === date);
  const apiTasks = items.map(studyPlanToExecutionTask);

  const postponed = getPostponedTasks(dayIndex);
  const mergedDetail: ExecutionDayDetail = {
    dayIndex,
    dailyTasks: [
      ...apiTasks.filter((task) => task.kind === "daily"),
      ...postponed.filter((task) => task.kind === "daily"),
    ],
    revisionTasks: [
      ...apiTasks.filter((task) => task.kind === "revision"),
      ...postponed.filter((task) => task.kind === "revision"),
    ],
    sessions: studyPlanSessions(items),
    outputs: {
      tasksCompleted: apiTasks.filter((task) => task.completed).length,
      totalTasks: apiTasks.length,
      totalSessions: studyPlanSessions(items).length,
      totalStudyMinutes: 0,
      quizAccuracy: null,
    },
  };

  return { day: { ...baseDay, date }, detail: mergedDetail };
}

export const useExecutionBoard = (dayIndex: number, weekOffset = 0, startOfWeek = getWeekStart()) => {
  return useQuery({
    // ["execution-board", dayIndex, weekOffset] stays a prefix, so existing
    // invalidations and lookups by that key still match.
    queryKey: ["execution-board", dayIndex, weekOffset, startOfWeek],
    queryFn: () => fetchExecutionBoard(dayIndex, weekOffset, startOfWeek),
    enabled: Number.isFinite(dayIndex),
  });
};
