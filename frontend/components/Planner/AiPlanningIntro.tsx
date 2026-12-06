"use client";

import {
  BrainCircuit,
  GraduationCap,
  PencilLine,
  Rocket,
  Settings2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

// The three selling points, each on its own line with its own icon.
const highlights: { icon: typeof BrainCircuit; text: string }[] = [
  { icon: BrainCircuit, get text() { return tx("نعتمد على أهم الدراسات في التخطيط", "Built on the leading research on planning"); } },
  { icon: SlidersHorizontal, get text() { return tx("بناءً على تفضيلاتك ومهامك خلال الأسبوع", "Based on your preferences and your tasks for the week"); } },
  { icon: PencilLine, get text() { return tx("مع القدرة على التعديل والإضافة في أي وقت", "And you can edit and add at any time"); } },
];

interface AiPlanningIntroProps {
  /** Decides the call to action: start the journey, or carry on with it. */
  hasPreferences: boolean;
  /** Whether every subject's lesson times are on the weekly schedule. */
  coursesScheduled?: boolean;
  /** How many subjects are still missing theirs, for the hint below. */
  missingCoursesCount?: number;
  /** Their names, when the server sent them — named in the hint. */
  missingSubjectNames?: string[];
  onStart: () => void;
}

/**
 * The card that opens the AI planning flow — shown on every visit, with the
 * button pointing at whatever the user still has to do.
 */
export default function AiPlanningIntro({
  hasPreferences,
  coursesScheduled = true,
  missingCoursesCount = 0,
  missingSubjectNames = [],
  onStart,
}: AiPlanningIntroProps) {
  const { t } = useI18n();
  // The preferences are saved but the lessons aren't — the one case the
  // hint below is a thing left to do rather than a description.
  const needsCourses = hasPreferences && !coursesScheduled;
  const hint = !hasPreferences
    ? t("وقت النوم، ساعات الدراسة، مدة الجلسة، وأوقاتك المشغولة", "Sleep time, study hours, session length and your busy times")
    : needsCourses
      ? missingSubjectNames.length > 0
        ? t(`بقي أن تضيف مواعيد الدروس لـ: ${missingSubjectNames.join("، ")}`, `Still to add: lesson times for ${missingSubjectNames.join(", ")}`)
        : missingCoursesCount > 0
        ? t(`بقي أن تضيف مواعيد الدروس لـ ${missingCoursesCount} من موادك`, `Still to add: lesson times for ${missingCoursesCount} of your subjects`)
        : t("بقي أن تضيف مواعيد دروسك الأسبوعية", "Still to add: your weekly lesson times")
      : t("تفضيلاتك جاهزة — تابع بإضافة أوقاتك المشغولة ثم أهدافك", "Your preferences are ready — next add your busy times, then your goals");

  return (
    <div
      className="mt-4 overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-blue-100 p-8 text-center shadow-md shadow-indigo-500/10 dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-blue-950/40 md:p-12"
    >
      <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-gradient-to-l from-indigo-600 dark:from-indigo-800 to-blue-400 dark:to-blue-600 text-white shadow-lg shadow-indigo-500/30">
        <Sparkles size={30} />
      </span>

      <h2 className="mt-6 text-2xl font-bold text-zinc-900 dark:text-zinc-100">
        {t("خطّط أسبوعك بالذكاء الاصطناعي", "Plan your week with AI")}
      </h2>

      <ul className="mx-auto mt-6 flex max-w-md flex-col gap-3 text-start">
        {highlights.map(({ icon: Icon, text }) => (
          <li
            key={text}
            className="flex items-center gap-3 rounded-xl border border-white/70 bg-white/70 px-4 py-3 text-sm font-medium leading-relaxed text-zinc-700 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-200 sm:text-base"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-600 dark:bg-blue-400/10 dark:text-blue-400">
              <Icon size={17} />
            </span>
            {text}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onStart}
        className="mx-auto mt-8 flex items-center gap-2 rounded-2xl bg-gradient-to-l from-indigo-600 dark:from-indigo-800 to-blue-400 dark:to-blue-600 px-8 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40"
      >
        <Rocket size={20} />
        {hasPreferences ? t("أكمل الرحلة", "Continue") : t("ابدأ الرحلة", "Get started")}
      </button>

      <p
        className={cn(
          "mt-4 flex items-center justify-center gap-1 text-xs",
          needsCourses ? "text-amber-600 dark:text-amber-400" : "text-zinc-400",
        )}
      >
        {needsCourses ? <GraduationCap size={13} /> : <Settings2 size={12} />}
        {hint}
      </p>
    </div>
  );
}
