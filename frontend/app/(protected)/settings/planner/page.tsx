"use client";

import { useEffect, useRef, useState } from "react";
import { TimeSelect, sleepMinutes } from "@/components/ui/TimeSelect";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarClock, CheckCircle2, GraduationCap } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/app/lib/utils";

import { usePlannerPreferences } from "@/app/hooks/usePlannerPreferences";
import { useUnsavedChangesGuard } from "@/app/hooks/useUnsavedChangesGuard";
import { useCoursesScheduleValidation } from "@/app/hooks/useCoursesSchedule";
import { courseSchedulesService } from "@/app/services/motqin";
import {
  PlannerPreferences,
} from "@/app/types/planner-preferences.types";

import { SettingsField } from "@/components/Settings/SettingsField";
import { CourseScheduleEditor } from "@/components/Settings/Planner/CourseScheduleEditor";
import { RegularBusyTimeEditor } from "@/components/Settings/Planner/RegularBusyTimeEditor";
import { UnsavedChangesDialog } from "@/components/Settings/UnsavedChangesDialog";
import GuidedTour, { TourStep } from "@/components/ui/GuidedTour";

// First-visit walkthrough of the three preferences the AI planner can't
// work without. Dismissing it is remembered so it doesn't nag, but coming
// back through the planner's "ابدأ الرحلة" button shows it again.
const TOUR_DONE_KEY = "planner-settings-tour-done";
const TOUR_STEPS: TourStep[] = [
  {
    target: "sleep",
    title: "أولًا: وقت نومك",
    description:
      "أدخل الوقت الذي تنام فيه عادةً ووقت استيقاظك. لن يضع المخطط أي مهمة خلال هذه الساعات.",
  },
  {
    target: "hours",
    title: "ثانيًا: ساعات الدراسة اليومية",
    description:
      "حدد أقل عدد ساعات تلتزم به يوميًا، وأقصى ما يمكنك تحمله. يوزع المخطط مهامك بين هذين الحدين.",
  },
  {
    target: "lessons",
    title: "ثالثًا: جدول دروسك",
    description:
      "أضف دروسك تحت كل يوم حتى لا تتعارض مع مهامك. تُحفظ كل درس فور إضافتها، ولا تنسَ حفظ التفضيلات بالأعلى بعد الانتهاء.",
  },
];


const numberInputClass =
  "w-24 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500";

// DayOfWeek, as the backend numbers it (0 = Sunday … 6 = Saturday).
const WEEK_START_OPTIONS: { value: number; label: string }[] = [
  { value: 6, label: "السبت" },
  { value: 0, label: "الأحد" },
  { value: 1, label: "الاثنين" },
  { value: 2, label: "الثلاثاء" },
  { value: 3, label: "الأربعاء" },
  { value: 4, label: "الخميس" },
  { value: 5, label: "الجمعة" },
];

type BusyTab = "courses" | "other";

const BUSY_TABS: { value: BusyTab; label: string; description: string; icon: typeof GraduationCap }[] = [
  {
    value: "courses",
    label: "جدول الدروس",
    description: "أضف دروسك تحت كل يوم من أيام الأسبوع.",
    icon: GraduationCap,
  },
  {
    value: "other",
    label: "أوقات مشغولة أخرى",
    description: "أضف موعدًا بعنوان، إما بوقت البداية والنهاية أو بمدة تقريبية.",
    icon: CalendarClock,
  },
];

const PlannerSettingsPage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  // "?return=/planner?tab=ai" — set by the AI-planning intro card so the
  // user lands back on it once their preferences are saved.
  const returnTo = searchParams.get("return");
  // Only a path on this site is followed.
  const safeReturn =
    returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : null;
  const queryClient = useQueryClient();
  // Whether every system subject of the student's grade has its class times
  // — the AI planner can't start without them. Re-asked by the courses
  // editor after every add or delete, so the chips below follow along.
  const {
    isComplete: coursesComplete,
    isLoaded: coursesLoaded,
    missingSubjects,
  } = useCoursesScheduleValidation();

  // The moment the last subject gets its class times, say so — once.
  const wasCompleteRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!safeReturn || !coursesLoaded) return;
    if (wasCompleteRef.current === false && coursesComplete) {
      toast.success("اكتملت مواعيد الدروس — اضغط حفظ للعودة إلى المخطط الذكي");
    }
    wasCompleteRef.current = coursesComplete;
  }, [safeReturn, coursesLoaded, coursesComplete]);

  const {
    preferences,
    hasPreferences,
    isLoading,
    isSaving,
    error,
    createPreferences,
    updatePreferences,
  } = usePlannerPreferences();

  const [draft, setDraft] = useState<PlannerPreferences | null>(null);
  // "?tab=other" picks the tab to land on; the AI planner links here with
  // "courses" when that's the part the user still has to fill in.
  const [busyTab, setBusyTab] = useState<BusyTab>(
    searchParams.get("tab") === "other" ? "other" : "courses",
  );

  // Walk a first-time user through the required fields once the form is
  // on screen. Users who already saved preferences know the page.
  const [tourDismissedBefore] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(TOUR_DONE_KEY) === "1";
    } catch {
      return false; // storage blocked — just show the tour
    }
  });
  const [tourClosed, setTourClosed] = useState(false);
  const tourOpen =
    !isLoading && !hasPreferences && !tourClosed && (Boolean(returnTo) || !tourDismissedBefore);

  /*
   * Sync the editable draft whenever preferences are loaded.
   *
   * This is preferable to the previous `initialized` render-state pattern
   * because the preferences now come from an async API request.
   */
  useEffect(() => {
    if (!isLoading) {
      setDraft(preferences);
    }
  }, [preferences, isLoading]);

  const closeTour = () => {
    setTourClosed(true);
    try {
      window.localStorage.setItem(TOUR_DONE_KEY, "1");
    } catch {
      // Not remembering is fine; it'll just show again next time.
    }
  };

  // Anything typed but not saved yet. Compared against what the hook holds
  // (the server copy, or the empty defaults for a new user).
  const isDirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(preferences);
  const { pendingHref, confirmLeave, cancelLeave } = useUnsavedChangesGuard(isDirty);

  if (isLoading || !draft) {
    return (
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        جاري التحميل...
      </p>
    );
  }

  // Validates and saves. Returns whether it succeeded so callers (the
  // unsaved-changes dialog) can decide whether to navigate afterwards.
  // Bedtime and wake-up must make sense together: not the same time, and at
  // least two hours apart (counting across midnight).
  const sleptMinutes = sleepMinutes(draft.startSleepTime, draft.endSleepTime);
  const sleepError =
    sleptMinutes === null
      ? null
      : sleptMinutes === 0
        ? "وقت النوم ووقت الاستيقاظ لا يمكن أن يكونا في نفس الوقت."
        : sleptMinutes < 120
          ? "يجب أن يكون بين وقت النوم ووقت الاستيقاظ ساعتان على الأقل."
          : null;

  const handleSave = async (): Promise<boolean> => {
    // Basic client-side validation — the sleep and hours fields start
    // empty for a new user, so these are what stop a blank save.
    if (!draft.startSleepTime || !draft.endSleepTime) {
      toast.error("يرجى تحديد وقت النوم والاستيقاظ.");
      return false;
    }

    if (sleepError) {
      toast.error(sleepError);
      return false;
    }

    if (draft.minWorkHours < 1) {
      toast.error(
        "الحد الأدنى لساعات الدراسة يجب أن يكون ساعة واحدة على الأقل.",
      );
      return false;
    }

    if (draft.maxWorkHours < 1) {
      toast.error(
        "الحد الأقصى لساعات الدراسة يجب أن يكون ساعة واحدة على الأقل.",
      );
      return false;
    }

    if (draft.minWorkHours > draft.maxWorkHours) {
      toast.error(
        "الحد الأدنى لساعات الدراسة لا يمكن أن يكون أكبر من الحد الأقصى.",
      );
      return false;
    }

    try {
      if (hasPreferences) {
        await updatePreferences(draft);
      } else {
        await createPreferences(draft);
      }
      // Everything reading the cached preferences (the hours badge, the
      // week's first day) picks up what was just saved.
      void queryClient.invalidateQueries({ queryKey: ["user-preferences"] });

      toast.success("تم حفظ التفضيلات");
      return true;
    } catch {
      toast.error("حدث خطأ أثناء حفظ التفضيلات.");
      return false;
    }
  };

  // Saves what changed, then — when opened from the AI planner — goes back
  // there, but only once the class times are complete; otherwise it points
  // at what's still missing.
  const saveAndReturn = async () => {
    if (isDirty && !(await handleSave())) return;
    if (!safeReturn) return;

    // Ask again rather than trust a cached answer: it decides where we go.
    const validation = await queryClient
      .fetchQuery({
        queryKey: ["courses-schedule-validation"],
        queryFn: () => courseSchedulesService.validate(),
        staleTime: 0,
      })
      .catch(() => null);
    if (!validation) {
      toast.error("تعذر التحقق من مواعيد الدروس، حاول مرة أخرى.");
      return;
    }
    if (!validation.isComplete) {
      const names = validation.missingSubjects.map((subject) => subject.name).join("، ");
      toast.error(names ? `أضف مواعيد الدروس لـ: ${names} أولًا` : "أكمل مواعيد دروسك الأسبوعية أولًا");
      setBusyTab("courses");
      document
        .querySelector('[data-tour="lessons"]')
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    router.push(safeReturn);
  };

  // With a way back, saving is also how the student returns — so it stays
  // clickable with nothing changed, once there are preferences to keep.
  const canSave = isDirty || (Boolean(safeReturn) && hasPreferences);

  return (
    <div className="flex flex-col gap-6">
      <GuidedTour
        steps={TOUR_STEPS}
        open={tourOpen}
        // The lessons step points at the courses tab of the busy-times card.
        onStepChange={(step) => {
          if (step.target === "lessons") setBusyTab("courses");
        }}
        onFinish={closeTour}
        onSkip={closeTour}
      />

      {pendingHref && (
        <UnsavedChangesDialog
          isSaving={isSaving}
          onStay={cancelLeave}
          onDiscard={confirmLeave}
          onSaveAndLeave={async () => {
            if (await handleSave()) confirmLeave();
          }}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            تفضيلات المخطط
          </h1>

          {error && <p className="mt-1 text-sm text-red-500 dark:text-red-400">{error}</p>}
        </div>
      <div className="flex flex-wrap items-center gap-2 self-start">
        {/* Back to the AI planner without saving (the unsaved-changes
            dialog still catches edits left behind). */}
        {safeReturn && (
          <Link
            href={safeReturn}
            className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-white dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowRight size={16} />
            رجوع إلى المخطط الذكي
          </Link>
        )}
        {/* Save */}
        <button
          type="button"
          onClick={saveAndReturn}
          // Nothing to save until a field differs from what's stored —
          // unless saving is also the way back to the AI planner.
          disabled={isSaving || !canSave}
          title={canSave ? undefined : "لا توجد تغييرات لحفظها"}
          className="rounded-full bg-blue-600 dark:bg-blue-700 px-6 py-2.5 font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "جاري الحفظ..." : safeReturn ? "حفظ والعودة إلى المخطط الذكي" : "حفظ التفضيلات"}
        </button>
      </div>
      </div>

      {/* Main Preferences */}
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-zinc-200 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
        {/* Sleep Time */}
        <div data-tour="sleep">
          <SettingsField
            label="وقت النوم"
            description="يُستخدم لاستبعاد ساعات نومك عند جدولة المهام"
          >
            <div className="flex items-center gap-3">
              {/* Bedtime is usually at night (م), waking in the morning (ص)
                  — each starts on that half of the day. */}
              <TimeSelect
                ariaLabel="وقت النوم"
                value={draft.startSleepTime}
                defaultPeriod="PM"
                invalid={!!sleepError}
                onChange={(value) => setDraft({ ...draft, startSleepTime: value })}
              />
  
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                إلى
              </span>
  
              <TimeSelect
                ariaLabel="وقت الاستيقاظ"
                value={draft.endSleepTime}
                defaultPeriod="AM"
                invalid={!!sleepError}
                onChange={(value) => setDraft({ ...draft, endSleepTime: value })}
              />
            </div>
            {sleepError && (
              <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{sleepError}</p>
            )}
          </SettingsField>
        </div>

        {/* Minimum + Maximum Study Hours */}
        <div data-tour="hours">
          <SettingsField
            label="ساعات الدراسة اليومية"
            description="حدد الحد الأدنى والحد الأقصى لساعات الدراسة اليومية"
          >
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  الحد الأدنى
                </span>
  
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={draft.minWorkHours || ""}
                  placeholder="مثال: 2"
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      minWorkHours: Number(e.target.value),
                    })
                  }
                  className={numberInputClass}
                />
              </div>
  
              <div className="flex flex-col gap-1">
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  الحد الأقصى
                </span>
  
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={draft.maxWorkHours || ""}
                  placeholder="مثال: 5"
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxWorkHours: Number(e.target.value),
                    })
                  }
                  className={numberInputClass}
                />
              </div>
            </div>
          </SettingsField>
        </div>

        {/* Pomodoro */}
        <SettingsField
          label="مدة الجلسة والاستراحة"
          description="المدة الافتراضية للجلسة، ومدة الاستراحة نفسها"
        >
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min={5}
              value={draft.pomodoroWorkingMinutes}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  pomodoroWorkingMinutes: Number(e.target.value),
                })
              }
              className={numberInputClass}
            />

            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              دقيقة جلسة، ثم
            </span>

            <input
              type="number"
              min={1}
              value={draft.pomodoroBreakMinutes}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  pomodoroBreakMinutes: Number(e.target.value),
                })
              }
              className={numberInputClass}
            />

            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              دقيقة استراحة
            </span>
          </div>
        </SettingsField>

        {/* Week start (startOfWeek) */}
        <SettingsField
          label="بداية الأسبوع"
          description="اليوم الذي يبدأ به أسبوعك في المخطط"
        >
          <select
            value={draft.startOfWeek}
            onChange={(e) =>
              setDraft({
                ...draft,
                startOfWeek: Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500"
          >
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </SettingsField>
      </div>

      {/* Busy Times — one card, two tabs */}
      <div
        data-tour="lessons"
        className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-2xl bg-zinc-100 p-1.5 dark:bg-zinc-800">
          {BUSY_TABS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setBusyTab(value)}
              className={cn(
                "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all",
                busyTab === value
                  ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200",
              )}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        <p className="mb-4 text-xs text-zinc-500 dark:text-zinc-400">
          {BUSY_TABS.find((tab) => tab.value === busyTab)?.description}
        </p>

        {/* From the AI planner: which subjects still need class times. A
            chip drops off as each one is added (and comes back on delete). */}
        {safeReturn && busyTab === "courses" && coursesLoaded && (
          coursesComplete ? (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 size={16} className="shrink-0" />
              اكتملت مواعيد الدروس — اضغط «حفظ والعودة إلى المخطط الذكي» بالأعلى
            </div>
          ) : (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30">
              <span className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                بقي أن تضيف مواعيد الدروس لـ:
              </span>
              {missingSubjects.map((subject) => (
                <span
                  key={subject.subjectID}
                  className="rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800"
                >
                  {subject.name}
                </span>
              ))}
            </div>
          )
        )}

        {busyTab === "courses" ? <CourseScheduleEditor /> : <RegularBusyTimeEditor />}
      </div>
    </div>
  );
};

export default PlannerSettingsPage;
