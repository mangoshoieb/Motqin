"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, PencilRuler, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { studyPlanErrorMessage } from "@/app/lib/study-plan-errors";
import { isAuthGateError } from "@/app/lib/api-error";
import DayCard from "@/components/DayCard";
import { weekData } from "@/app/data/days";
import { StudyPlanDuration, studyPlansService } from "@/app/services/motqin";
import { LoadError } from "@/components/Planner/LoadError";
import {
  applyStudyPlansToDay,
  currentWeekDates,
  weekdayIndexOf,
  dateOnly,
  formatPlannerDate,
  nextFreePriority,
  priorityForPosition,
  sortByPriority,
} from "@/app/lib/study-plan";
import { cn } from "@/app/lib/utils";
import Link from "next/link";
import { PlannerViewSwitch } from "@/components/Planner/PlannerViewSwitch";
import { PeriodPager } from "@/components/Planner/PeriodPager";
import AiPlanningSection from "@/components/Planner/AiPlanningSection";
import NextWeekBoard from "@/components/Planner/NextWeekBoard";
import { AddTaskDialog } from "@/components/ExecutionBoard/AddTaskDialog";
import { ExecutionTask } from "@/app/types/execution-board.types";
import { useWeekStart, useWorkHourLimits } from "@/app/hooks/useUserPreferences";
import { useBoardDrag } from "@/app/hooks/useBoardDrag";
import { usePlannerPerformance } from "@/app/hooks/usePlannerPerformance";
import { BoardDragGhost } from "@/components/Planner/BoardDragGhost";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

type PlanningTab = "ai" | "manual";

const planningTabs: {
  value: PlanningTab;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { value: "ai", get label() { return tx("التخطيط بالذكاء الاصطناعي", "AI planning"); }, icon: Sparkles },
  { value: "manual", get label() { return tx("التخطيط اليدوي", "Manual planning"); }, icon: PencilRuler },
];

const Planner = () => {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [planningTab, setPlanningTab] = useState<PlanningTab>(
    searchParams.get("tab") === "manual" ? "manual" : "ai",
  );
  // The day whose "إضافة مهمة" opened the dialog (null = closed).
  const [addTaskDate, setAddTaskDate] = useState<string | null>(null);

  // Arriving with "?tab=ai" (back from the planner preferences): glide down
  // to the AI planning card and light it up for a moment, so the student
  // lands where they left off rather than at the top of the page.
  const planningRef = useRef<HTMLElement>(null);
  const [highlightPlanning, setHighlightPlanning] = useState(false);
  const scrolledToPlanning = useRef(false);


  // The top board shows the current week by default and pages back through
  // earlier weeks or ahead to coming ones (weekOffset < 0 / > 0).
  const [weekOffset, setWeekOffset] = useState(0);
  const isCurrentWeek = weekOffset === 0;
  // The week starts on the student's chosen day (startOfWeek).
  const weekStart = useWeekStart();
  const dates = currentWeekDates(weekOffset, weekStart);
  const nextWeekDates = currentWeekDates(1, weekStart);
  // A weekday's date in the week shown (dayIndex 1 = Sunday … 7 = Saturday).
  const dateOfDay = (dayIndex: number) => dates.find((date) => weekdayIndexOf(date) === dayIndex);
  const todayDate = dateOnly(new Date());
  // Daily min/max study hours from the planner preferences — colours the
  // hours badge on each day card.
  const { limits: hourLimits } = useWorkHourLimits();
  const weekQueryKey = ["study-plans", "week", weekOffset, dates[0], dates[6]];
  const { data: studyPlans, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: weekQueryKey,
    // GET /study-plan/filter with the week's own bounds (CustomRange), so the
    // board shows exactly the days it lays out, whatever the week's first day.
    queryFn: () =>
      studyPlansService.filter({
        duration: StudyPlanDuration.CustomRange,
        startDate: dates[0],
        endDate: dates[6],
      }),
    placeholderData: (previous) => previous,
  });

  // Each day's hours studied and sessions done, from the server (see
  // usePlannerPerformance); days it doesn't cover keep the numbers worked
  // out from the plans themselves (completed sessions only).
  const performanceByDate = usePlannerPerformance(dates[0], dates[6]);

  // Waits for the week board above to load (it decides where the card ends
  // up), then gives the layout a beat to settle before scrolling — smoothly,
  // so it reads as moving down the page rather than a jump.
  useEffect(() => {
    if (scrolledToPlanning.current || isLoading || searchParams.get("tab") !== "ai") return;
    let fadeTimer: number | undefined;
    // Marked done only once it has actually scrolled, so a re-run of this
    // effect before then reschedules instead of skipping it.
    const scrollTimer = window.setTimeout(() => {
      scrolledToPlanning.current = true;
      planningRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setHighlightPlanning(true);
      fadeTimer = window.setTimeout(() => setHighlightPlanning(false), 2200);
    }, 350);
    return () => {
      window.clearTimeout(scrollTimer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
    };
  }, [isLoading, searchParams]);

  const weekTitle = isCurrentWeek
    ? t("الأسبوع الحالي", "This week")
    : weekOffset === -1
      ? t("الأسبوع السابق", "Last week")
      : weekOffset === 1
        ? t("الأسبوع القادم", "Next week")
        : weekOffset === -2
          ? t("قبل أسبوعين", "Two weeks ago")
          : weekOffset === 2
            ? t("بعد أسبوعين", "In two weeks")
            : weekOffset < 0
              ? t(`قبل ${-weekOffset} أسابيع`, `${-weekOffset} weeks ago`)
              : t(`بعد ${weekOffset} أسابيع`, `In ${weekOffset} weeks`);

  // In the week's own order: it opens on the chosen first day.
  const days = dates.map((date, position) => {
    const day = weekData.find((weekday) => weekday.index === weekdayIndexOf(date)) ?? weekData[position];
    const items = studyPlans?.items.filter((item) => item.date === date) ?? [];
    const dayPerformance = performanceByDate.get(date);
    return {
      ...applyStudyPlansToDay(
        { ...day, date, isToday: date === todayDate },
        items,
      ),
      ...(dayPerformance && {
        // Hours to one decimal, like the local fallback.
        workingHours: Math.round(dayPerformance.productiveMinutes / 6) / 10,
        workingMinutes: dayPerformance.productiveMinutes,
        focusSessions: dayPerformance.completedSessionsCount,
      }),
      isFuture: date > todayDate,
      isPast: date < todayDate,
      isLast: position === dates.length - 1,
    };
  });

  // Drag a task into a day (the same one or another). While dragging, the
  // card shows a gap where the task will land; on drop it is inserted right
  // there — before `beforeTaskId`, or last when that's undefined — and the
  // day is renumbered by position exactly like reordering on the execution
  // board: the first three rows are ★★★ / ★★ / ★, the rest lose their stars.
  // Everything goes through PUT /study-plan/{id} with { date, priority }.
  // The backend refuses past dates, and DayCard already blocks dropping there.
  const moveTask = async (
    taskId: string,
    targetDate: string,
    beforeTaskId?: string,
  ) => {
    const items = studyPlans?.items ?? [];
    const moved = items.find((item) => String(item.id) === taskId);
    if (!moved) return;

    // The day's order without the moved task, then the task slotted in.
    const ordered = sortByPriority(
      items.filter((item) => item.date === targetDate && item.id !== moved.id),
      (item) => item.priority,
    );
    const to = beforeTaskId
      ? ordered.findIndex((item) => String(item.id) === beforeTaskId)
      : -1;
    ordered.splice(to < 0 ? ordered.length : to, 0, moved);

    const priorities = new Map<number, number>();
    ordered.forEach((item, index) => {
      const priority = priorityForPosition(index);
      if (priority !== item.priority) priorities.set(item.id, priority);
    });

    const dateChanged = moved.date !== targetDate;
    // The day the task left closes the gap: its remaining tasks move up so
    // the freed slot (e.g. ★★★) goes to the next one in line.
    if (dateChanged) {
      sortByPriority(
        items.filter((item) => item.date === moved.date && item.id !== moved.id),
        (item) => item.priority,
      ).forEach((item, index) => {
        const priority = priorityForPosition(index);
        if (priority !== item.priority) priorities.set(item.id, priority);
      });
    }
    if (!dateChanged && priorities.size === 0) return;

    // Show the new order right away; the refetch below confirms it (or
    // puts things back if the server disagreed).
    queryClient.setQueryData<typeof studyPlans>(
      weekQueryKey,
      (current) =>
        current && {
          ...current,
          items: current.items.map((item) => ({
            ...item,
            date: item.id === moved.id ? targetDate : item.date,
            priority: priorities.get(item.id) ?? item.priority,
          })),
        },
    );

    const updates = [...priorities].map(([id, priority]) =>
      studyPlansService.update(id, {
        priority,
        ...(id === moved.id && dateChanged ? { date: targetDate } : {}),
      }),
    );
    if (dateChanged && !priorities.has(moved.id)) {
      updates.push(studyPlansService.update(moved.id, { date: targetDate }));
    }

    try {
      await Promise.all(updates);
      if (dateChanged)
        toastSuccess(`تم نقل المهمة إلى ${formatPlannerDate(targetDate)}`, `Task moved to ${formatPlannerDate(targetDate)}`);
    } catch (error) {
      // The refetch below puts the task back where the server kept it.
      if (!isAuthGateError(error)) toast.error(
        studyPlanErrorMessage(
          error,
          dateChanged ? t("تعذر نقل المهمة إلى هذا اليوم", "Couldn't move the task to this day") : t("تعذر حفظ ترتيب الأولويات", "Couldn't save the priority order"),
        ),
      );
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      queryClient.invalidateQueries({ queryKey: ["execution-board"] });
    }
  };

  // A task added from the board takes the day's first free focus slot,
  // exactly as one added on the execution board does; the dialog has
  // already created it and refreshed the list.
  const onTaskAdded = (task: ExecutionTask) => {
    if (!addTaskDate) return;
    const dayItems =
      studyPlans?.items.filter((item) => item.date === addTaskDate) ?? [];
    const priority = nextFreePriority(dayItems.map((item) => item.priority));
    if (priority === 0) return;
    void studyPlansService
      .update(Number(task.id), { priority })
      .then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
      .catch(() => toast.error(t("تعذر حفظ أولوية المهمة", "Couldn't save the task's priority")));
  };

  // Drag and drop on the board (pointer-based, see useBoardDrag): a drop
  // lands the task in the target day at the gap it was showing.
  const {
    drag: boardDrag,
    onTaskPointerDown,
    registerDropResolver,
    shouldSuppressClick,
  } = useBoardDrag({
    tasks: (studyPlans?.items ?? []).map((item) => ({
      id: String(item.id),
      title: item.title,
      priorityValue: item.priority,
    })),
    onDrop: (taskId, dayIndex, beforeTaskId) => void moveTask(taskId, dateOfDay(dayIndex) ?? dates[0], beforeTaskId),
  });

  // The checkbox is a toggle on the server too — DayCard handles the
  // optimistic flip and reverts if this throws.
  const updateTaskCompletion = async (taskId: string) => {
    try {
      await studyPlansService.toggleStatus(Number(taskId));
      await queryClient.invalidateQueries({ queryKey: ["study-plans"] });
    } catch (error) {
      toast.error(t("تعذر حفظ حالة المهمة", "Couldn't save the task's status"));
      throw error;
    }
  };

  return (
    <main className="h-full w-full bg-zinc-100 dark:bg-zinc-950">
      <div className="px-6 py-8">
        {/* Same layout as the execution board's header: the view switch and
            preferences on top, then the title with the week arrows on its
            left, and the week's dates under it. */}
        <div className="mb-6 flex flex-col gap-6 px-17">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <PlannerViewSwitch />

            <Link
              href="/settings/planner"
              className="shrink-0 px-5 py-2.5 rounded-full border border-zinc-200 text-zinc-600 text-sm font-medium transition hover:bg-white dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {t("تفضيلات المخطط", "Planner preferences")}
            </Link>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">{weekTitle}</h1>
              <PeriodPager
                onPrevious={() => setWeekOffset((offset) => offset - 1)}
                onNext={() => setWeekOffset((offset) => offset + 1)}
                previousLabel={t("الأسبوع السابق", "Last week")}
                nextLabel={t("الأسبوع التالي", "Next week")}
              />
              {isFetching && !isLoading && (
                <RefreshCw
                  size={16}
                  aria-label={t("جاري التحديث", "Updating")}
                  className="animate-spin text-blue-500 dark:text-blue-400"
                />
              )}
            </div>
            <p className="mt-1 text-start text-zinc-500 dark:text-zinc-400" dir="ltr">
              {formatPlannerDate(dates[0])} - {formatPlannerDate(dates[6])}
            </p>
          </div>
        </div>

        <div className="h-[75vh] flex rounded-xl overflow-hidden max-w-[99vw] border border-zinc-200 shadow-sm dark:border-zinc-800">
          {days.map((day) => (
            <div key={day.index} className="flex-1 overflow-hidden">
              <DayCard
                {...day}
                onClick={() => {
                  if (shouldSuppressClick()) return;
                  router.push(`/planner/execution/${day.index}?week=${weekOffset}`);
                }}
                hourLimits={hourLimits}
                onTaskComplete={updateTaskCompletion}
                droppable
                boardDrag={boardDrag}
                onTaskPointerDown={onTaskPointerDown}
                registerDropResolver={registerDropResolver}
                // Opens the add-task dialog right here, for that day.
                onAddTask={
                  day.isPast
                    ? undefined
                    : () => setAddTaskDate(dateOfDay(day.index) ?? null)
                }
              />
            </div>
          ))}
        </div>

        {isLoading && (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            {t("جاري تحميل مهام الأسبوع...", "Loading the week's tasks...")}
          </p>
        )}

        {/* A failed load says so (with a retry) instead of an empty week. */}
        {isError && !isFetching && (
          <LoadError
            message={t("تعذر تحميل مهام الأسبوع.", "Couldn't load the week's tasks.")}
            onRetry={() => void refetch()}
          />
        )}

        <BoardDragGhost drag={boardDrag} />

        {addTaskDate && (
          <AddTaskDialog
            date={addTaskDate}
            onCreated={onTaskAdded}
            onClose={() => setAddTaskDate(null)}
          />
        )}

        {/* Planning next week: AI-generated from goals, or built by hand day by day. */}
        <section
          ref={planningRef}
          className={cn(
            "mt-10 scroll-mt-6 rounded-3xl transition-shadow duration-700",
            highlightPlanning && "shadow-[0_0_0_4px_rgba(59,130,246,0.35)] dark:shadow-[0_0_0_4px_rgba(59,130,246,0.25)]",
          )}
        >
          <div className="mb-4 flex items-baseline gap-2">
            <CalendarDays
              className="text-blue-600 dark:text-blue-400"
              size={22}
            />
            <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {t("التخطيط للأسبوع القادم", "Plan next week")}
            </h2>
            <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              {formatPlannerDate(nextWeekDates[0])} -{" "}
              {formatPlannerDate(nextWeekDates[6])}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-2xl bg-zinc-200/70 p-1.5 dark:bg-zinc-900">
            {planningTabs.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setPlanningTab(value)}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold transition-all",
                  planningTab === value
                    ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-800 dark:text-blue-400"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200",
                )}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>

          {planningTab === "ai" ? (
            <AiPlanningSection onPlanned={() => setPlanningTab("manual")} />
          ) : (
            <NextWeekBoard />
          )}
        </section>
      </div>
    </main>
  );
};

export default Planner;
