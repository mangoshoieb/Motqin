"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import {
  BusyTime,
  BusyTimeMode,
  BusyTimePayload,
  busyTimesService,
} from "@/app/services/motqin";
import { wallClock } from "@/app/lib/date";
import { localeFor } from "@/app/lib/i18n";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const inputClass =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500";

interface Draft {
  title: string;
  mode: BusyTimeMode;
  startTime: string;
  endTime: string;
  durationInMinutes: string;
  isRepeated: boolean;
  // Repeated: the span of dates it repeats over. One-off: `date` is the
  // single day it happens on.
  startDate: string;
  endDate: string;
  date: string;
}

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const emptyDraft: Draft = {
  title: "",
  mode: "range",
  startTime: "09:00",
  endTime: "10:00",
  durationInMinutes: "120",
  isRepeated: false,
  startDate: "",
  endDate: "",
  date: todayIso(),
};

const formatDate = (value?: string) => (value ? value.slice(0, 10) : "");

const dayLabel = (value?: string) => {
  if (!value) return "";
  const date = new Date(`${formatDate(value)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? formatDate(value)
    : date.toLocaleDateString(localeFor("ar-EG"), { weekday: "long", day: "numeric", month: "long" });
};

export const RegularBusyTimeEditor = () => {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ["repeated-busy-times"],
    queryFn: busyTimesService.getRepeated,
  });
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<number | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["repeated-busy-times"] });

  const buildPayload = (): BusyTimePayload => {
    const payload: BusyTimePayload = {
      isRepeated: draft.isRepeated,
      title: draft.title.trim(),
    };

    if (draft.mode === "range") {
      // → one wire format: TimeOnly "HH:mm:ss"
      payload.startTime = `${wallClock(draft.startTime)}:00`;
      payload.endTime = `${wallClock(draft.endTime)}:00`;
    } else {
      payload.durationInMinutes = Number(draft.durationInMinutes);
    }

    if (draft.isRepeated) {
      // → no dates = open: repeats every week with no end (the server keeps null)
      if (draft.startDate) payload.startDate = draft.startDate;
      if (draft.endDate) payload.endDate = draft.endDate;
    } else {
      // A one-off happens on exactly one day.
      payload.startDate = draft.date;
      payload.endDate = draft.date;
    }

    return payload;
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!draft.title.trim()) throw new Error("title-required");
      if (draft.mode === "range" && draft.startTime >= draft.endTime) {
        throw new Error("invalid-time-range");
      }
      if (draft.mode === "duration" && Number(draft.durationInMinutes) <= 0) {
        throw new Error("invalid-duration");
      }
      // → both dates or none (none = open, the server's default)
      if (draft.isRepeated && !draft.startDate !== !draft.endDate) {
        throw new Error("dates-required");
      }
      if (draft.isRepeated && draft.startDate && draft.startDate > draft.endDate) {
        throw new Error("invalid-date-range");
      }
      if (!draft.isRepeated && !draft.date) {
        throw new Error("date-required");
      }

      const payload = buildPayload();
      return editingId === null
        ? busyTimesService.create(payload)
        : busyTimesService.update(editingId, payload);
    },
    onSuccess: () => {
      if (editingId === null) toastSuccess("تمت إضافة الوقت المشغول", "Busy time added");
      else toastSuccess("تم تحديث الوقت المشغول", "Busy time updated");
      setDraft(emptyDraft);
      setEditingId(null);
      refresh();
    },
    onError: (error) => {
      const messages: Record<string, string> = {
        "title-required": t("العنوان مطلوب.", "The title is required."),
        "invalid-time-range": t("وقت النهاية يجب أن يكون بعد وقت البداية.", "The end time must be after the start time."),
        "invalid-duration": t("المدة يجب أن تكون أكبر من صفر.", "The duration must be more than zero."),
        "dates-required": t("حدد تاريخي البداية والنهاية معًا، أو اتركهما فارغين.", "Set both the start and end dates, or leave both empty."),
        "invalid-date-range": t("تاريخ النهاية يجب أن يكون بعد تاريخ البداية.", "The end date must be after the start date."),
        "date-required": t("يرجى اختيار اليوم.", "Choose the day."),
      };
      toast.error(messages[error.message] ?? t("حدث خطأ أثناء حفظ الوقت المشغول.", "Something went wrong while saving the busy time."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: busyTimesService.remove,
    onSuccess: () => {
      toastSuccess("تم حذف الوقت المشغول", "Busy time deleted");
      refresh();
    },
    onError: () => toast.error(t("حدث خطأ أثناء حذف الوقت المشغول.", "Something went wrong while deleting the busy time.")),
  });

  const editBusyTime = (item: BusyTime) => {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      // → the server sends null for the unused one: a null check, not undefined
      mode: item.durationInMinutes != null && !item.startTime ? "duration" : "range",
      startTime: wallClock(item.startTime) || "09:00",
      endTime: wallClock(item.endTime) || "10:00",
      durationInMinutes: String(item.durationInMinutes ?? 120),
      isRepeated: item.isRepeated,
      startDate: formatDate(item.startDate),
      endDate: formatDate(item.endDate),
      date: formatDate(item.startDate) || todayIso(),
    });
  };

  const items = [...(data?.tasks ?? []), ...(data?.courses ?? [])];

  return (
    <div className="space-y-5">
      <div className="space-y-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {t("العنوان", "Title")}
          <input
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            placeholder={t("مثال: موعد طبيب أو نشاط رياضي", "e.g. A doctor's appointment or sports")}
            className={inputClass}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
            <input type="radio" checked={draft.mode === "range"} onChange={() => setDraft({ ...draft, mode: "range" })} />
            {t("وقت البداية والنهاية", "Start and end time")}
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700">
            <input type="radio" checked={draft.mode === "duration"} onChange={() => setDraft({ ...draft, mode: "duration" })} />
            {t("مدة فقط", "Duration only")}
          </label>
        </div>

        {draft.mode === "range" ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">{t("من", "From")}<input type="time" value={draft.startTime} onChange={(event) => setDraft({ ...draft, startTime: event.target.value })} className={inputClass} /></label>
            <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">{t("إلى", "To")}<input type="time" value={draft.endTime} onChange={(event) => setDraft({ ...draft, endTime: event.target.value })} className={inputClass} /></label>
          </div>
        ) : (
          <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">{t("المدة بالدقائق", "Duration in minutes")}<input type="number" min={1} value={draft.durationInMinutes} onChange={(event) => setDraft({ ...draft, durationInMinutes: event.target.value })} className={inputClass} /></label>
        )}

        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input type="checkbox" checked={draft.isRepeated} onChange={(event) => setDraft({ ...draft, isRepeated: event.target.checked })} />
          {t("هذا الوقت متكرر", "This time repeats")}
        </label>

        {!draft.isRepeated && (
          <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">
            {t("اليوم", "Day")}
            <input
              type="date"
              value={draft.date}
              onChange={(event) => setDraft({ ...draft, date: event.target.value })}
              className={inputClass}
            />
            {draft.date && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{dayLabel(draft.date)}</span>
            )}
          </label>
        )}

        {draft.isRepeated && (
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">{t("يبدأ التكرار", "Repeat starts")}<input type="date" value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} className={inputClass} /></label>
            <label className="flex flex-col gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">{t("ينتهي التكرار", "Repeat ends")}<input type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} className={inputClass} /></label>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="flex items-center gap-2 rounded-lg bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"><Plus size={16} />{saveMutation.isPending ? t("جاري الحفظ...", "Saving...") : editingId === null ? t("إضافة وقت", "Add a time") : t("حفظ التعديل", "Save changes")}</button>
        {editingId !== null && <button type="button" onClick={() => { setDraft(emptyDraft); setEditingId(null); }} className="flex items-center gap-2 rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"><X size={16} />{t("إلغاء", "Cancel")}</button>}
      </div>

      <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">{t("الأوقات المضافة", "Added times")}</h3>
        {isPending && <p className="text-sm text-zinc-500">{t("جاري التحميل...", "Loading...")}</p>}
        {!isPending && items.length === 0 && <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("لم تتم إضافة أوقات بعد.", "No times added yet.")}</p>}
        {items.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"><span className="truncate text-zinc-700 dark:text-zinc-300">{item.title} - {item.durationInMinutes !== undefined ? t(`${item.durationInMinutes} دقيقة`, `${item.durationInMinutes} min`) : t(`${wallClock(item.startTime)} إلى ${wallClock(item.endTime)}`, `${wallClock(item.startTime)} to ${wallClock(item.endTime)}`)}{item.isRepeated ? t(" - متكرر", " - repeats") : item.startDate ? ` - ${dayLabel(item.startDate)}` : ""}</span><span className="flex gap-2"><button type="button" title={t("تعديل", "Edit")} onClick={() => editBusyTime(item)} className="text-zinc-500 hover:text-blue-600 dark:hover:text-blue-300"><Pencil size={16} /></button><button type="button" title={t("حذف", "Delete")} onClick={() => deleteMutation.mutate(item.id)} className="text-zinc-500 hover:text-red-600 dark:hover:text-red-300"><Trash2 size={16} /></button></span></div>)}
      </div>
    </div>
  );
};