"use client";

import { useState, type FormEvent } from "react";
import type { CustomLessonPayload } from "@/app/services/lesson.service";
import { useI18n } from "@/app/hooks/useI18n";

// Same bounds the backend puts on CreateCustomizedLessonDto /
// UpdateCustomizedLessonDto.title.
const MIN_LENGTH = 2;
const MAX_LENGTH = 200;

const inputClass =
  "mt-1 w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-zinc-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300";

interface LessonFormDialogProps {
  title: string;
  submitLabel: string;
  initialLesson?: Lesson;
  isPending?: boolean;
  onSubmit: (payload: CustomLessonPayload) => void;
  onCancel: () => void;
}

// Popup to add a lesson of the student's own under a subject, or rename one.
// Just the title for now — the other lesson fields aren't used yet.
export const LessonFormDialog = ({
  title,
  submitLabel,
  initialLesson,
  isPending = false,
  onSubmit,
  onCancel,
}: LessonFormDialogProps) => {
  const { t } = useI18n();
  const [lessonTitle, setLessonTitle] = useState(initialLesson?.title ?? "");

  const trimmed = lessonTitle.trim();
  const tooShort = trimmed.length < MIN_LENGTH;

  // Only the title is asked for. An edit sends the lesson's existing
  // duration and notes back unchanged so saving a new title can't wipe them.
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (tooShort || isPending) return;
    onSubmit(
      initialLesson
        ? {
            title: trimmed,
            estimatedDuration: initialLesson.estimatedDuration ?? null,
            notes: initialLesson.notes ?? [],
          }
        : { title: trimmed },
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-6"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
        className="w-full max-w-md flex flex-col gap-4 rounded-3xl bg-white border border-zinc-200 p-6 dark:bg-zinc-900 dark:border-zinc-800"
      >
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{title}</h2>

        <label className={labelClass}>
          {t("عنوان الدرس", "Lesson title")}
          <input
            autoFocus
            dir="auto"
            value={lessonTitle}
            maxLength={MAX_LENGTH}
            onChange={(event) => setLessonTitle(event.target.value)}
            placeholder={t("مثال: الحمض والقاعدة", "e.g. Acids and bases")}
            className={inputClass}
          />
          {lessonTitle.length > 0 && tooShort && (
            <span className="mt-1 block text-xs font-normal text-red-600 dark:text-red-400">
              {t("يجب أن يتكون العنوان من حرفين على الأقل.", "The title must be at least 2 characters.")}
            </span>
          )}
        </label>

        <div className="flex items-center gap-3 mt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-5 py-2.5 rounded-full border border-zinc-200 text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t("إلغاء", "Cancel")}
          </button>
          <button
            type="submit"
            disabled={tooShort || isPending}
            className="flex-1 px-5 py-2.5 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-semibold transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending ? t("جاري الحفظ...", "Saving...") : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
