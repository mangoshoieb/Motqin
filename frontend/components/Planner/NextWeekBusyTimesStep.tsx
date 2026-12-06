"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { weekData } from "@/app/data/days";
import { currentWeekDates, formatPlannerDate, weekdayIndexOf } from "@/app/lib/study-plan";
import { useWeekStart } from "@/app/hooks/useUserPreferences";
import { cn } from "@/app/lib/utils";
import { wallClock } from "@/app/lib/date";
import { BusyTime, BusyTimeMode, BusyTimePayload, busyTimesService } from "@/app/services/motqin";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500";

interface Draft {
  dayIndex: number; // 1..7, Sunday first — same as weekData
  title: string;
  mode: BusyTimeMode;
  startTime: string;
  endTime: string;
  durationInMinutes: string;
}

const emptyDraft: Draft = {
  dayIndex: 1,
  title: "",
  mode: "range",
  startTime: "09:00",
  endTime: "10:00",
  durationInMinutes: "60",
};

interface NextWeekBusyTimesStepProps {
  onContinue: () => void;
}

/**
 * One-off busy times for next week only (a doctor's appointment, a trip…) —
 * distinct from the repeating ones in the planner preferences. Optional:
 * adding nothing and continuing is fine.
 *
 * There's no endpoint to list non-repeating busy times, so what was added
 * in this session is kept locally for display and removal.
 */
export default function NextWeekBusyTimesStep({ onContinue }: NextWeekBusyTimesStepProps) {
  const { t } = useI18n();
  // Next week from the student's chosen first day.
  const weekStart = useWeekStart();
  const dates = currentWeekDates(1, weekStart);
  // The days in that week's order.
  const orderedDays = dates
    .map((date) => weekData.find((day) => day.index === weekdayIndexOf(date)))
    .filter((day): day is (typeof weekData)[number] => !!day);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [added, setAdded] = useState<(BusyTime & { dayIndex: number })[]>([]);

  const dateFor = (dayIndex: number) => dates.find((date) => weekdayIndexOf(date) === dayIndex);

  const addMutation = useMutation({
    mutationFn: async () => {
      const title = draft.title.trim();
      if (!title) throw new Error("title-required");
      if (draft.mode === "range" && draft.startTime >= draft.endTime) throw new Error("invalid-time-range");
      if (draft.mode === "duration" && Number(draft.durationInMinutes) <= 0) throw new Error("invalid-duration");

      const date = dateFor(draft.dayIndex);
      // POST /user-preferences/busytime — a one-off on a specific next-week
      // date. Per the API doc the body carries EITHER startTime/endTime OR
      // durationInMinutes (never both). The times are the student's own clock,
      // "2026-11-28T10:00:00" with no Z and no time-zone conversion.
      const at = (time: string) => `${date}T${time}:00`;
      const payload: BusyTimePayload =
        draft.mode === "range"
          ? { title, isRepeated: false, startDate: date, endDate: date, startTime: at(draft.startTime), endTime: at(draft.endTime) }
          : { title, isRepeated: false, startDate: date, endDate: date, durationInMinutes: Number(draft.durationInMinutes) };
      return busyTimesService.create(payload);
    },
    onSuccess: (created) => {
      setAdded((prev) => [...prev, { ...created, dayIndex: draft.dayIndex }]);
      setDraft((prev) => ({ ...emptyDraft, dayIndex: prev.dayIndex }));
      toastSuccess("تمت إضافة الوقت المشغول", "Busy time added");
    },
    onError: (error) => {
      const messages: Record<string, string> = {
        "title-required": t("العنوان مطلوب.", "The title is required."),
        "invalid-time-range": t("وقت النهاية يجب أن يكون بعد وقت البداية.", "The end time must be after the start time."),
        "invalid-duration": t("المدة يجب أن تكون أكبر من صفر.", "The duration must be more than zero."),
      };
      toast.error(messages[error.message] ?? t("حدث خطأ أثناء حفظ الوقت المشغول.", "Something went wrong while saving the busy time."));
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => busyTimesService.remove(id),
    onSuccess: (_, id) => setAdded((prev) => prev.filter((b) => b.id !== id)),
    onError: () => toast.error(t("تعذر حذف الوقت المشغول.", "Couldn't delete the busy time.")),
  });

  // Shown as the student picked it: 10:00 is 10:00.
  const localTime = (value?: string) => wallClock(value);
  const describe = (busy: BusyTime) =>
    busy.durationInMinutes
      ? t(`${busy.durationInMinutes} دقيقة`, `${busy.durationInMinutes} min`)
      : `${localTime(busy.startTime)} – ${localTime(busy.endTime)}`;

  return (
    <div
      className="mt-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-1 flex items-center gap-2">
        <CalendarClock className="text-blue-600 dark:text-blue-400" size={22} />
        <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
          {t("أوقاتك المشغولة في الأسبوع القادم", "Your busy times next week")}
        </h2>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          {t("اختياري", "Optional")}
        </span>
      </div>
      <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400">
        {t(
          `هل لديك مواعيد أو ارتباطات خاصة بالأسبوع القادم (${formatPlannerDate(dates[0])} - ${formatPlannerDate(dates[6])})؟ أضفها هنا ليتجنبها الذكاء الاصطناعي عند توزيع مهامك. الأوقات المتكررة كل أسبوع تُدار من صفحة التفضيلات.`,
          `Any appointments or commitments next week (${formatPlannerDate(dates[0])} - ${formatPlannerDate(dates[6])})? Add them here so AI avoids them when spreading your tasks. Times that repeat every week are managed from the preferences page.`,
        )}
      </p>

      {/* Day picker */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {orderedDays.map((day) => (
          <button
            key={day.index}
            type="button"
            onClick={() => setDraft({ ...draft, dayIndex: day.index })}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
              draft.dayIndex === day.index
                ? "border-blue-600 bg-blue-600/10 text-blue-700 dark:border-blue-500 dark:text-blue-300"
                : "border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:hover:border-zinc-600 dark:border-zinc-700 dark:text-zinc-300",
            )}
          >
            {day.dayName}
            <span className="ms-1 text-[10px] font-normal text-zinc-400">
              {formatPlannerDate(dateFor(day.index) ?? "")}
            </span>
          </button>
        ))}
      </div>

      {/* How the time is given — sits above the fields it switches. */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">{t("طريقة تحديد الوقت", "How to set the time")}</span>
        <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs dark:border-zinc-700 dark:bg-zinc-800">
          {(["range", "duration"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDraft({ ...draft, mode })}
              className={cn(
                "rounded-md px-3 py-1.5 font-semibold transition",
                draft.mode === mode
                  ? "bg-blue-600 dark:bg-blue-700 text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
              )}
            >
              {mode === "range" ? t("من – إلى", "From – to") : t("مدة فقط", "Duration only")}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto_auto] lg:items-end">
        <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
          {t("العنوان", "Title")}
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder={t("مثال: موعد طبيب", "e.g. Doctor's appointment")}
            className={inputClass}
          />
        </label>

        {draft.mode === "range" ? (
          <>
            <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {t("من", "From")}
              <input
                type="time"
                value={draft.startTime}
                onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {t("إلى", "To")}
              <input
                type="time"
                value={draft.endTime}
                onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
                className={inputClass}
              />
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 lg:col-span-2">
            {t("المدة بالدقائق", "Duration in minutes")}
            <input
              type="number"
              min={1}
              value={draft.durationInMinutes}
              onChange={(e) => setDraft({ ...draft, durationInMinutes: e.target.value })}
              className={inputClass}
            />
          </label>
        )}
      </div>

      <button
        type="button"
        onClick={() => addMutation.mutate()}
        disabled={addMutation.isPending}
        className="mt-3 flex items-center gap-1.5 rounded-lg bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Plus size={16} />
        {addMutation.isPending ? t("جاري الحفظ...", "Saving...") : t("إضافة وقت", "Add a time")}
      </button>

      {added.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          {added.map((busy) => (
            <li
              key={busy.id}
              className="flex items-center gap-3 rounded-xl bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-800/60"
            >
              <span className="rounded-lg bg-blue-600/10 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                {weekData[busy.dayIndex - 1]?.dayName}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-zinc-800 dark:text-zinc-200">
                {busy.title}
              </span>
              <span className="flex items-center gap-1 text-xs text-zinc-500">
                <Clock size={12} />
                {describe(busy)}
              </span>
              <button
                type="button"
                title={t("حذف", "Delete")}
                onClick={() => removeMutation.mutate(busy.id)}
                className="text-zinc-400 transition hover:text-red-600 dark:hover:text-red-300"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-5 dark:border-zinc-800">
        <button
          type="button"
          onClick={onContinue}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800"
        >
          {t("متابعة إلى الأهداف", "Continue to goals")}
          <ArrowLeft size={15} />
        </button>
      </div>
    </div>
  );
}
