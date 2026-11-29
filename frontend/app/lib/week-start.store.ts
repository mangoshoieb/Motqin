"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

// The student's first day of the week (startOfWeek in the planner
// preferences; DayOfWeek: 0 = Sunday … 6 = Saturday). Kept here so the week
// helpers (currentWeekDates & co.) can use it from anywhere — query
// functions included — without every caller passing it along. It's filled
// from GET /user-preferences/planner/basic (useWeekStart) and right after the
// preferences are saved, and remembered so a reload starts on the right day.
interface WeekStartState {
  startOfWeek: number;
  setStartOfWeek: (day: number) => void;
}

export const useWeekStartStore = create<WeekStartState>()(
  persist(
    (set) => ({
      startOfWeek: 0,
      setStartOfWeek: (day) => {
        if (Number.isInteger(day) && day >= 0 && day <= 6) set({ startOfWeek: day });
      },
    }),
    { name: "motqin:week-start" },
  ),
);

export const getWeekStart = () => useWeekStartStore.getState().startOfWeek;
