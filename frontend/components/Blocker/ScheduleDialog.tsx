"use client";

import { useEffect, useState } from "react";
import { Clock, ListChecks, Moon, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import { useCreateSchedule, useUpdateSchedule } from "@/app/hooks/useDistractionBlocker";
import { useWeekDays } from "@/app/hooks/useLookups";
import { WEEK_DAYS_FALLBACK } from "@/app/constants/distraction-blocker.constants";
import { formatUsage } from "@/app/constants/focus.constants";
import {
  blockerErrorMessage,
  crossesMidnight,
  formatTimeOfDay,
  toHHmm,
} from "@/app/lib/distraction-blocker";
import { BlockSchedule, BlockScheduleInput } from "@/app/types/distraction-blocker.types";
import { lookupName } from "@/app/types/lookup.types";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

type ScheduleKind = "window" | "plan";

const KINDS: { value: ScheduleKind; label: string; description: string; icon: typeof Clock }[] = [
  {
    value: "window",
    get label() { return tx("فترة زمنية", "Time window"); },
    get description() { return tx("يحجب بين وقتين في الأيام التي تختارها.", "Blocks between two times on the days you choose."); },
    icon: Clock,
  },
  {
    value: "plan",
    get label() { return tx("حتى إنهاء خطة اليوم", "Until today's plan is done"); },
    get description() { return tx("يحجب طوال اليوم، ويُرفع بعد إنهاء مهام اليوم ومراجعاته.", "Blocks all day and lifts once today's tasks and reviews are done."); },
    icon: ListChecks,
  },
];

const timeInputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500";

// Minutes from start to end, wrapping past midnight.
export const windowMinutes = (start: string, end: string) => {
  const toMinutes = (time: string) => {
    const [h, m] = toHHmm(time).split(":").map(Number);
    return h * 60 + m;
  };
  return (toMinutes(end) - toMinutes(start) + 1440) % 1440;
};

interface ScheduleDialogProps {
  // null when adding a new one.
  schedule: BlockSchedule | null;
  // All of the student's schedules — each day can have only one enabled
  // "until the plan is done" schedule.
  schedules: BlockSchedule[];
  onClose: () => void;
}

export const ScheduleDialog = ({ schedule, schedules, onClose }: ScheduleDialogProps) => {
  const { t } = useI18n();
  const createSchedule = useCreateSchedule();
  const updateSchedule = useUpdateSchedule();
  const { data: weekDaysData } = useWeekDays();
  const weekDays = weekDaysData?.length ? weekDaysData : WEEK_DAYS_FALLBACK;

  const [kind, setKind] = useState<ScheduleKind>(
    schedule?.blockUntilPlanCompleted ? "plan" : "window",
  );
  const [days, setDays] = useState<number[]>(schedule?.days ?? []);
  const [startTime, setStartTime] = useState(toHHmm(schedule?.startTime) || "17:00");
  const [endTime, setEndTime] = useState(toHHmm(schedule?.endTime) || "22:00");
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isEnabled = schedule?.isEnabled ?? true;
  const saving = createSchedule.isPending || updateSchedule.isPending;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  // Days another enabled plan schedule already covers.
  const takenPlanDays = new Set(
    kind === "plan" && isEnabled
      ? schedules
          .filter((s) => s.id !== schedule?.id && s.isEnabled && s.blockUntilPlanCompleted)
          .flatMap((s) => s.days)
      : [],
  );
  const conflicts = days.filter((day) => takenPlanDays.has(day));
  const dayName = (value: number) => lookupName(weekDays.find((d) => d.value === value)) || value;

  const validationError =
    days.length === 0
      ? tried
        ? t("اختر يومًا واحدًا على الأقل.", "Choose at least one day.")
        : null
      : conflicts.length > 0
        ? t(
            `هذه الأيام لها جدول «حتى إنهاء الخطة» مفعّل بالفعل: ${conflicts.map(dayName).join("، ")}.`,
            `These days already have an "Until the plan is done" schedule on: ${conflicts.map(dayName).join(", ")}.`,
          )
        : kind === "window" && (!startTime || !endTime)
          ? t("حدد وقت بداية الحجب ونهايته.", "Set the blocking start and end times.")
          : kind === "window" && startTime === endTime
            ? t("وقت البداية والنهاية لا يمكن أن يتطابقا.", "The start and end times can't be the same.")
            : null;

  const selectable = weekDays.filter((d) => !takenPlanDays.has(d.value)).map((d) => d.value);
  const allSelected = selectable.length > 0 && selectable.every((day) => days.includes(day));

  const toggleDay = (day: number) => {
    setServerError(null);
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSubmit = async () => {
    setTried(true);
    if (days.length === 0 || validationError) return;

    const sortedDays = [...days].sort((a, b) => a - b);
    const input: BlockScheduleInput =
      kind === "plan"
        ? { days: sortedDays, blockUntilPlanCompleted: true, isEnabled }
        : { days: sortedDays, blockUntilPlanCompleted: false, startTime, endTime, isEnabled };

    setServerError(null);
    try {
      if (schedule) {
        await updateSchedule.mutateAsync({ id: schedule.id, input });
        toastSuccess("تم حفظ الجدول", "Schedule saved");
      } else {
        await createSchedule.mutateAsync(input);
        toastSuccess("تمت إضافة الجدول، وسيصل إلى هاتفك تلقائيًا", "Schedule added; it reaches your phone on its own");
      }
      onClose();
    } catch (error) {
      setServerError(blockerErrorMessage(error));
    }
  };

  const minutes = kind === "window" && startTime && endTime ? windowMinutes(startTime, endTime) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-dialog-title"
      onClick={() => !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <h2 id="schedule-dialog-title" className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {schedule ? t("تعديل جدول الحجب", "Edit the blocking schedule") : t("جدول حجب جديد", "New blocking schedule")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t("إغلاق", "Close")}
            className="flex size-8 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex flex-col gap-6 overflow-y-auto px-6 py-5">
            {/* Kind */}
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map(({ value, label, description, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setKind(value);
                    setServerError(null);
                  }}
                  aria-pressed={kind === value}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition",
                    kind === value
                      ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/30"
                      : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-600",
                  )}
                >
                  <span
                    className={cn(
                      "flex items-center gap-2 text-sm font-bold",
                      kind === value ? "text-blue-700 dark:text-blue-300" : "text-zinc-800 dark:text-zinc-200",
                    )}
                  >
                    <Icon size={16} />
                    {label}
                  </span>
                  <span className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{description}</span>
                </button>
              ))}
            </div>

            {/* Days */}
            <fieldset className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t("الأيام", "Days")}</legend>
                <button
                  type="button"
                  onClick={() => {
                    setServerError(null);
                    setDays(allSelected ? [] : selectable);
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  {allSelected ? t("إلغاء الكل", "Clear all") : t("كل الأيام", "Every day")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {weekDays.map((day) => {
                  const taken = takenPlanDays.has(day.value);
                  const selected = days.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      disabled={taken && !selected}
                      aria-pressed={selected}
                      title={taken ? t("لهذا اليوم جدول آخر «حتى إنهاء الخطة»", "This day has another \"Until the plan is done\" schedule") : undefined}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-sm font-semibold transition",
                        selected
                          ? taken
                            ? "border-red-400 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
                            : "border-blue-600 bg-blue-600 dark:bg-blue-700 text-white"
                          : "border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800",
                        taken && !selected && "cursor-not-allowed line-through opacity-40",
                      )}
                    >
                      {lookupName(day)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Times */}
            {kind === "window" && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t("من", "From")}</span>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(event) => {
                        setStartTime(event.target.value);
                        setServerError(null);
                      }}
                      className={timeInputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t("إلى", "To")}</span>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(event) => {
                        setEndTime(event.target.value);
                        setServerError(null);
                      }}
                      className={timeInputClass}
                    />
                  </label>
                </div>
                {minutes > 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {crossesMidnight(startTime, endTime) && <Moon size={13} className="shrink-0" />}
                    {crossesMidnight(startTime, endTime)
                      ? t(
                          `يمتد عبر منتصف الليل حتى ${formatTimeOfDay(endTime)} في اليوم التالي — ${formatUsage(minutes)} حجب.`,
                          `Runs past midnight until ${formatTimeOfDay(endTime)} the next day — ${formatUsage(minutes)} of blocking.`,
                        )
                      : t(`${formatUsage(minutes)} حجب كل يوم مختار.`, `${formatUsage(minutes)} of blocking on each chosen day.`)}
                  </p>
                )}
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("الأوقات حسب ساعة هاتفك.", "Times follow your phone's clock.")}</p>
              </div>
            )}

            {(validationError || serverError) && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/30 dark:text-red-300">
                {validationError ?? serverError}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-zinc-100 px-6 py-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {t("إلغاء", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(validationError)}
              className="rounded-lg bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? t("جاري الحفظ...", "Saving...") : schedule ? t("حفظ التعديلات", "Save changes") : t("إضافة الجدول", "Add the schedule")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
