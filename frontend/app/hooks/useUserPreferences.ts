"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWeekStartStore } from "@/app/lib/week-start.store";
import { userPreferencesService } from "@/app/services/user-preferences.service";

// GET /user-preferences, cached through react-query so the planner board,
// the execution board and anything else that needs a limit share one fetch.
// `data` is null while the user hasn't saved preferences yet.
export function useUserPreferences() {
  return useQuery({
    queryKey: ["user-preferences"],
    queryFn: () => userPreferencesService.getPreferences(),
    staleTime: 5 * 60 * 1000,
  });
}

// The daily study-hours window from the preferences, or null until they're
// loaded / when none are saved.
export function useWorkHourLimits() {
  const { data, isLoading } = useUserPreferences();
  const limits =
    data && data.maxWorkHours > 0 ? { min: data.minWorkHours, max: data.maxWorkHours } : null;
  return { limits, isLoading };
}

// The student's first day of the week (0 = Sunday … 6 = Saturday). The
// saved preference wins and is copied into the week-start store, which the
// week helpers read; until it loads, the store's remembered value is used.
export function useWeekStart() {
  const { data } = useUserPreferences();
  const stored = useWeekStartStore((state) => state.startOfWeek);
  const setStartOfWeek = useWeekStartStore((state) => state.setStartOfWeek);
  const saved = data?.startOfWeek;
  useEffect(() => {
    if (typeof saved === "number") setStartOfWeek(saved);
  }, [saved, setStartOfWeek]);
  return typeof saved === "number" ? saved : stored;
}
