"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useGetSubjects } from "@/app/hooks/useGetSubjects";
import { useGetLessons } from "@/app/hooks/useGetLessons";
import { goalPriorityOptions } from "@/app/constants/goal.constants";
import { Goal, GoalSource } from "@/app/types/goal.types";
import { TaskPriority } from "@/app/types/planner.types";
import { GoalPicker } from "@/components/Planner/GoalPicker";
import { PerformanceSwitch } from "@/components/ui/PerformanceSwitch";
import { studyPlanErrorMessage } from "@/app/lib/study-plan-errors";
import { aiService, AiPlanResult } from "@/app/services/motqin";
import { useUserPreferences } from "@/app/hooks/useUserPreferences";
import {
  checkGoalSplit,
  FALLBACK_SESSION_MINUTES,
  goalToPlanItem,
  MAX_SPLIT_DAYS,
} from "@/app/lib/ai-goals";
import { AiPlanResultDialog } from "@/components/Planner/AiPlanResultDialog";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

let goalIdCounter = 0;
const nextGoalId = () => `goal-${Date.now()}-${goalIdCounter++}`;

function NumberStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-2xl bg-input/50 p-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))}
        className="flex size-7 items-center justify-center rounded-xl bg-background text-zinc-600 shadow-sm hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
      >
        <Minus size={14} />
      </button>

      <span className="min-w-14 text-center text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {value}
        {suffix}
      </span>

      <button
        type="button"
        onClick={() => onChange(Math.min(max, +(value + step).toFixed(2)))}
        className="flex size-7 items-center justify-center rounded-xl bg-background text-zinc-600 shadow-sm hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

interface GoalsSectionProps {
  // Called once the AI has planned next week — the page switches to the
  // manual board so the generated tasks are visible right away.
  onPlanned?: () => void;
  // Back to the busy-times stage, to add an appointment that was forgotten.
  onBack?: () => void;
}

export default function GoalsSection({ onPlanned, onBack }: GoalsSectionProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [source, setSource] = useState<GoalSource>("systematic");

  const [subjectId, setSubjectId] = useState<string>("");
  const [lessonId, setLessonId] = useState<string>("");
  const [regularTitle, setRegularTitle] = useState("");

  const [goalCategoryId, setGoalCategoryId] = useState<number | null>(null);
  const [goalCategoryTitle, setGoalCategoryTitle] = useState<string | undefined>();
  const [estimatedHours, setEstimatedHours] = useState(1);
  const [breakdownCount, setBreakdownCount] = useState(1);
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [notes, setNotes] = useState("");
  const [countsInPerformance, setCountsInPerformance] = useState(true);

  const [goals, setGoals] = useState<Goal[]>([]);
  // What the AI planner answered — shown in a popup; closing it moves on to
  // the planned week (onPlanned).
  const [planResult, setPlanResult] = useState<AiPlanResult | null>(null);

  const generatePlan = useMutation({
    mutationFn: (items: Goal[]) => aiService.planWithAi(items.map(goalToPlanItem)),
    onSuccess: (result) => {
      setGoals([]);
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      if (result) {
        setPlanResult(result);
      } else {
        toastSuccess("تم توليد خطة الأسبوع القادم", "Next week's plan is ready");
        onPlanned?.();
      }
    },
    onError: (error) => toast.error(studyPlanErrorMessage(error, t("تعذر توليد الخطة، حاول مرة أخرى.", "Couldn't generate the plan, try again."))),
  });

  const { data: subjects } = useGetSubjects();
  const { data: lessonsData, isFetching: lessonsLoading } =
    useGetLessons(subjectId);

  const selectedSubject = subjects?.find(
    (s) => String(s.subjectID) === subjectId
  );
  const selectedLesson = lessonsData?.lessons?.find(
    (l) => String(l.lessonId) === lessonId
  );

  const resolvedTitle =
    source === "systematic" ? selectedLesson?.title ?? "" : regularTitle.trim();

  // The saved session length: a split needs at least one session a day.
  const { data: preferences } = useUserPreferences();
  const sessionMinutes = preferences?.pomodoroWorkingMinutes || FALLBACK_SESSION_MINUTES;
  const splitError = checkGoalSplit(Math.round(estimatedHours * 60), breakdownCount, sessionMinutes);
  const daysLabel = (n: number) =>
    t(n === 1 ? "يوم واحد" : n === 2 ? "يومين" : `${n} أيام`, n === 1 ? "1 day" : `${n} days`);

  const isValid = resolvedTitle.length > 0 && estimatedHours > 0 && splitError === null;

  const resetForm = () => {
    setSubjectId("");
    setLessonId("");
    setRegularTitle("");
    setGoalCategoryId(null);
    setGoalCategoryTitle(undefined);
    setEstimatedHours(1);
    setBreakdownCount(1);
    setPriority("medium");
    setNotes("");
    setCountsInPerformance(true);
  };

  const handleSubmit = () => {
    if (!isValid) return;

    const goal: Goal = {
      id: nextGoalId(),
      title: resolvedTitle,
      source,
      subjectId: selectedSubject?.subjectID,
      subjectName: selectedSubject?.name,
      lessonId: selectedLesson?.lessonId,
      lessonName: selectedLesson?.title,
      goalCategoryId,
      goalCategoryTitle,
      notes: notes.trim(),
      estimatedHours,
      breakdownCount,
      priority,
      rolloverToNextWeek: false,
      countsInPerformance,
    };

    setGoals((prev) => [...prev, goal]);
    resetForm();
  };

  const handleRemove = (goalId: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
  };

  return (
    <div
      className="mt-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Target className="text-blue-600 dark:text-blue-400" size={22} />
        <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
          {t("أهداف الأسبوع القادم", "Next week's goals")}
        </h2>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="ms-auto flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-blue-800 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
          >
            <ArrowRight size={14} />
            <CalendarClock size={14} />
            {t("العودة إلى الأوقات المشغولة", "Back to busy times")}
          </button>
        )}
      </div>
      <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400">
        {t(
          "أضف هنا الأهداف التي تريد تحقيقها في الأسبوع القادم، وسيقوم الذكاء الاصطناعي بتوزيعها على أيام الأسبوع تلقائيًا.",
          "Add the goals you want to reach next week, and AI will spread them across the days of the week for you.",
        )}
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* مصدر الهدف */}
        <div className="space-y-4 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
            {t("مصدر الهدف", "Goal source")}
          </h3>

          <div className="inline-flex items-center gap-1.5 rounded-2xl bg-zinc-100 p-1.5 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => {
                setSource("systematic");
              }}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-bold transition-all",
                source === "systematic"
                  ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              )}
            >
              {t("هدف من الدروس", "Goal from lessons")}
            </button>
            <button
              type="button"
              onClick={() => {
                setSource("regular");
              }}
              className={cn(
                "rounded-xl px-4 py-2 text-sm font-bold transition-all",
                source === "regular"
                  ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-900 dark:text-blue-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              )}
            >
              {t("هدف عادي", "Regular goal")}
            </button>
          </div>

          {source === "systematic" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {t("المادة", "Subject")}
                </label>
                <Select
                  value={subjectId}
                  onValueChange={(v) => {
                    setSubjectId(v ?? "");
                    setLessonId("");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("اختر المادة", "Choose the subject")}>
                      {(v: string | null) =>
                        v
                          ? subjects?.find((s) => String(s.subjectID) === v)
                              ?.name
                          : t("اختر المادة", "Choose the subject")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {subjects?.map((subject) => (
                      <SelectItem
                        key={subject.subjectID}
                        value={String(subject.subjectID)}
                      >
                        {subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {t("الدرس", "Lesson")}
                </label>
                <Select
                  value={lessonId}
                  onValueChange={(v) => setLessonId(v ?? "")}
                  disabled={!subjectId}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={
                        lessonsLoading ? t("جارِ التحميل...", "Loading...") : t("اختر الدرس", "Choose the lesson")
                      }
                    >
                      {(v: string | null) =>
                        v
                          ? lessonsData?.lessons?.find(
                              (l) => String(l.lessonId) === v
                            )?.title
                          : lessonsLoading
                          ? t("جارِ التحميل...", "Loading...")
                          : t("اختر الدرس", "Choose the lesson")
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {lessonsData?.lessons?.map((lesson) => (
                      <SelectItem
                        key={lesson.lessonId}
                        value={String(lesson.lessonId)}
                      >
                        {lesson.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t("عنوان الهدف", "Goal title")}
              </label>
              <input
                value={regularTitle}
                onChange={(e) => {
                  setRegularTitle(e.target.value);
                }}
                placeholder={t("مثال: مراجعة الفصل الثاني", "e.g. Review chapter two")}
                className="w-full rounded-xl border border-zinc-200 bg-transparent px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:text-zinc-100 dark:focus:ring-blue-950"
              />
            </div>
          )}
        </div>

        {/* تفاصيل الهدف */}
        <div className="space-y-4 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
            {t("تفاصيل الهدف", "Goal details")}
          </h3>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {t("فئة الهدف", "Goal category")} <span className="font-normal text-zinc-400">{t("(اختياري)", "(optional)")}</span>
            </label>
            <GoalPicker
              value={goalCategoryId}
              onChange={(id, goal) => {
                setGoalCategoryId(id);
                setGoalCategoryTitle(goal?.title);
              }}
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {t("الساعات المقدرة", "Estimated hours")}
            </label>
            <NumberStepper
              value={estimatedHours}
              onChange={(v) => {
                setEstimatedHours(v);
              }}
              min={0.5}
              max={40}
              step={0.5}
              suffix={t(" س", " h")}
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {t("التقسيم على عدد أيام", "Split into N days")}
            </label>
            <NumberStepper
              value={breakdownCount}
              onChange={(v) => {
                const next = Math.round(v);
                setBreakdownCount(next);
              }}
              min={1}
              max={MAX_SPLIT_DAYS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {t("الأولوية", "Priority")}
            </label>
            <Select
              value={priority}
              onValueChange={(v) => setPriority(v as TaskPriority)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(v: string | null) =>
                    goalPriorityOptions.find((opt) => opt.value === v)?.label
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {goalPriorityOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              <StickyNote size={13} />
              {t("ملاحظات للمخطط الذكي (اختياري)", "Notes for the smart planner (optional)")}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder={t("مثال: أفضّل الدراسة صباحًا، أو ركّز على حل التمارين أكثر من القراءة", "e.g. I prefer studying in the morning, or focus on exercises more than reading")}
              className="w-full resize-none rounded-xl border border-zinc-200 bg-transparent px-3 py-2 text-sm text-zinc-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:text-zinc-100 dark:focus:ring-blue-950"
            />
            <p className="text-[11px] text-zinc-400">
              {t("كل سطر يُرسل كملاحظة مستقلة تساعد الذكاء الاصطناعي على توزيع المهام بشكل أفضل.", "Each line is sent as its own note to help AI spread the tasks better.")}
            </p>
          </div>

          <PerformanceSwitch checked={countsInPerformance} onChange={setCountsInPerformance} className="flex w-fit" />
        </div>
      </div>

      {splitError && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {splitError === "fewerDays"
            ? t(
                `الوقت قليل على ${daysLabel(breakdownCount)}: كل يوم يحتاج جلسة تركيز واحدة على الأقل (${sessionMinutes} دقيقة). اختر أيامًا أقل أو ساعات أكثر.`,
                `Too little time for ${daysLabel(breakdownCount)}: each day needs at least one focus session (${sessionMinutes} min). Choose fewer days or more hours.`,
              )
            : t(
                "أكثر من 12 ساعة في اليوم: اختر أيامًا أكثر أو ساعات أقل.",
                "More than 12 hours a day: choose more days or fewer hours.",
              )}
        </p>
      )}

      <div className="mt-6 flex justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={handleSubmit}
          disabled={!isValid}
          className="px-6"
        >
          {t("إضافة الهدف إلى القائمة", "Add the goal to the list")}
        </Button>
      </div>

      {/* الأهداف المضافة */}
      {goals.length > 0 && (
        <div className="mt-8 space-y-3 border-t border-zinc-100 pt-6 dark:border-zinc-800">
          <h3 className="mb-2 text-sm font-bold text-zinc-700 dark:text-zinc-300">
            {t("أهداف الأسبوع القادم", "Next week's goals")} ({goals.length})
          </h3>

          {goals.map((goal) => (
            <div
              key={goal.id}
              className="animate-in fade-in-0 zoom-in-95 relative overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-100 p-5 shadow-md shadow-indigo-500/10 duration-300 dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-blue-950/40"
            >
              <Sparkles
                className="pointer-events-none absolute -end-3 -top-3 text-indigo-100 dark:text-indigo-900/50"
                size={80}
                strokeWidth={1}
              />

              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 dark:bg-indigo-700 text-white shadow-sm">
                    <BookOpen size={18} />
                  </span>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                      {goal.title}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {goal.goalCategoryTitle && (
                        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          {goal.goalCategoryTitle}
                        </span>
                      )}
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {
                          goalPriorityOptions.find(
                            (o) => o.value === goal.priority
                          )?.label
                        }
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-zinc-500 shadow-sm dark:bg-zinc-800 dark:text-zinc-400">
                        {t(`${goal.estimatedHours} س · مقسم على ${daysLabel(goal.breakdownCount)}`, `${goal.estimatedHours} h · split into ${daysLabel(goal.breakdownCount)}`)}
                      </span>
                      {goal.countsInPerformance === false && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          {t("لا يُحسب في الأداء", "Doesn't count in performance")}
                        </span>
                      )}
                    </div>

                    {goal.notes && (
                      <p className="flex items-start gap-1.5 whitespace-pre-line text-xs text-zinc-500 dark:text-zinc-400">
                        <StickyNote size={13} className="mt-0.5 shrink-0" />
                        {goal.notes}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(goal.id)}
                  className="relative shrink-0 rounded-lg p-1.5 text-zinc-400 hover:bg-white hover:text-red-500 dark:hover:text-red-300 dark:hover:bg-zinc-800"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* توليد الخطة بالذكاء الاصطناعي */}
      <div className="mt-6 border-t border-zinc-100 pt-6 dark:border-zinc-800">
        <button
          type="button"
          disabled={goals.length === 0 || generatePlan.isPending}
          onClick={() => generatePlan.mutate(goals)}
          className="flex w-[60%] m-auto items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-indigo-600 dark:from-indigo-800 to-blue-400 dark:to-blue-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
        >
          {generatePlan.isPending ? (
            <RefreshCw size={20} className="animate-spin" />
          ) : (
            <Sparkles size={20} />
          )}
          {generatePlan.isPending
            ? t("جاري توليد الخطة...", "Generating the plan...")
            : t("توليد خطة الأسبوع القادم بالذكاء الاصطناعي", "Generate next week's plan with AI")}
        </button>

        {goals.length === 0 && (
          <p className="mt-2 flex items-center justify-center gap-1 text-center text-xs text-zinc-400">
            <RefreshCw size={12} />
            {t("أضف هدفًا واحدًا على الأقل ليتمكن الذكاء الاصطناعي من توليد الخطة", "Add at least one goal so AI can generate the plan")}
          </p>
        )}
      </div>

      {planResult && (
        <AiPlanResultDialog
          result={planResult}
          onClose={() => {
            setPlanResult(null);
            onPlanned?.();
          }}
        />
      )}
    </div>
  );
}
