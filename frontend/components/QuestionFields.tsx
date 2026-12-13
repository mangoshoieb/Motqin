"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ImageIcon, Maximize2, Music, Plus, X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { ImageLightbox } from "@/components/ImageLightbox";
import { QUESTION_CATEGORIES, type QuestionCategoryValue } from "@/app/constants/question.constants";
import {
  MIN_OPTIONS,
  type QuestionDraft,
  type QuestionDraftErrors,
} from "@/app/lib/question-draft";
import { useI18n } from "@/app/hooks/useI18n";

export const questionInputClass =
  "mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500";
const inputClass = questionInputClass;
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-300";
const hintClass = "mt-1 block text-xs font-normal text-zinc-500 dark:text-zinc-400";
const errorClass = "mt-1 block text-xs font-normal text-red-600 dark:text-red-400";

const Required = () => <span className="text-red-500 dark:text-red-400"> *</span>;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="flex flex-col gap-4 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
    <legend className="px-2 text-sm font-bold text-blue-700 dark:text-blue-400">{title}</legend>
    {children}
  </fieldset>
);

// A data: URL for previewing an image File. Read asynchronously, and only
// returned while it still belongs to the current file.
export function useImagePreview(file: File | null) {
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => {
      if (!cancelled && typeof reader.result === "string") setPreview({ file, url: reader.result });
    };
    reader.readAsDataURL(file);
    return () => {
      cancelled = true;
      reader.abort();
    };
  }, [file]);
  return file && preview?.file === file ? preview.url : null;
}

// Optional single-file picker (image / audio). Shows the chosen file — with
// a thumbnail for images — and lets the student replace or clear it.
// Editing: the saved file (existingUrl) shows until replaced or removed.
const FilePicker = ({
  label,
  accept,
  icon,
  file,
  preview,
  existingUrl,
  onClearExisting,
  onChange,
}: {
  label: string;
  accept: string;
  icon: ReactNode;
  file: File | null;
  preview?: boolean;
  existingUrl?: string | null;
  onClearExisting?: () => void;
  onChange: (file: File | null) => void;
}) => {
  const { t } = useI18n();
  const localUrl = useImagePreview(preview ? file : null);
  // → a new file wins; otherwise the saved one
  const url = file ? localUrl : preview ? (existingUrl ?? null) : null;
  const name = file?.name ?? t("الملف الحالي", "Current file");
  const [enlarged, setEnlarged] = useState(false);

  return (
    <div className={labelClass}>
      {label}
      {file || existingUrl ? (
        <div className="mt-1 flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800">
          {url ? (
            <button
              type="button"
              onClick={() => setEnlarged(true)}
              aria-label={t("عرض الصورة بحجم كبير", "View the image full size")}
              title={t("عرض الصورة", "View the image")}
              className="group relative size-12 shrink-0 overflow-hidden rounded-lg ring-1 ring-zinc-200 dark:ring-zinc-700"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
              <img src={url} alt="" className="size-full object-cover transition group-hover:scale-105" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="size-4" />
              </span>
            </button>
          ) : (
            icon
          )}
          {url ? (
            <button
              type="button"
              onClick={() => setEnlarged(true)}
              className="flex-1 truncate text-start font-normal hover:text-blue-600 dark:hover:text-blue-400"
              dir="auto"
            >
              {name}
            </button>
          ) : (
            <span className="flex-1 truncate font-normal" dir="auto">{name}</span>
          )}
          {url && enlarged && (
            <ImageLightbox src={url} caption={name} onClose={() => setEnlarged(false)} />
          )}
          <label className="cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-700 dark:hover:text-blue-300 dark:text-blue-400">
            {t("تغيير", "Change")}
            <input
              type="file"
              accept={accept}
              className="hidden"
              onChange={(event) => event.target.files?.[0] && onChange(event.target.files[0])}
            />
          </label>
          <button
            type="button"
            // → a new file goes back to the saved one; then the saved one goes
            onClick={() => (file ? onChange(null) : onClearExisting?.())}
            aria-label={t(`إزالة ${label}`, `Remove ${label}`)}
            className="rounded-full p-1 text-zinc-400 transition hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2 text-sm font-normal text-zinc-500 transition hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-300 dark:border-zinc-700 dark:text-zinc-400">
          {icon}
          {t("اختر ملفًا", "Choose a file")}
          <input
            type="file"
            accept={accept}
            className="hidden"
            onChange={(event) => onChange(event.target.files?.[0] ?? null)}
          />
        </label>
      )}
    </div>
  );
};

interface QuestionFieldsProps {
  draft: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  errors: QuestionDraftErrors;
  showErrors: boolean;
  // Keeps radio groups apart when several forms are on one page.
  idPrefix: string;
  // The title, explanation, image and audio are edited on the info card
  // itself (the AI review page), so the form keeps only the rest.
  infoInCard?: boolean;
}

// Every field of a question: the information row, its MCQ card, and the
// optional fill-in-the-blank card. Controlled — the parent owns the draft.
export const QuestionFields = ({
  draft,
  onChange,
  errors,
  showErrors,
  idPrefix,
  infoInCard = false,
}: QuestionFieldsProps) => {
  const { t } = useI18n();
  const showError = (message?: string) =>
    showErrors && message ? <span className={errorClass}>{message}</span> : null;

  const removeOption = (index: number) => {
    const { correctIndex } = draft;
    onChange({
      options: draft.options.filter((_, i) => i !== index),
      correctIndex:
        correctIndex === null || correctIndex === index
          ? null
          : correctIndex > index
            ? correctIndex - 1
            : correctIndex,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <Section title={t("المعلومة", "Point")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            {t("الفئة", "Category")}
            <select
              value={draft.category}
              onChange={(event) => onChange({ category: event.target.value as QuestionCategoryValue })}
              className={cn(inputClass, "cursor-pointer")}
            >
              {QUESTION_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          {!infoInCard && (
            <label className={labelClass}>
              {t("العنوان (اختياري)", "Title (optional)")}
              <input
                dir="auto"
                value={draft.title}
                onChange={(event) => onChange({ title: event.target.value })}
                className={inputClass}
              />
            </label>
          )}
        </div>

        <label className={labelClass}>
          {t("الوصف", "Description")}<Required />
          <textarea
            dir="auto"
            rows={2}
            value={draft.description}
            onChange={(event) => onChange({ description: event.target.value })}
            className={cn(inputClass, "resize-y")}
          />
          <span className={hintClass}>{t("يظهر عند الضغط على المعلومة في صفحة الدرس.", "Shows when the point is clicked on the lesson page.")}</span>
          {showError(errors.description)}
        </label>

        {!infoInCard && (
          <>
            <label className={labelClass}>
              {t("الشرح", "Explanation")}<Required />
              <textarea
                dir="auto"
                rows={3}
                value={draft.explanation}
                onChange={(event) => onChange({ explanation: event.target.value })}
                className={cn(inputClass, "resize-y")}
              />
              <span className={hintClass}>
                {t("شرح تفصيلي يساعد على فهم المعلومة، ويظهر في بطاقتها أثناء جلسة المراجعة.", "A detailed explanation that helps understand the point; it shows on its card during the review session.")}
              </span>
              {showError(errors.explanation)}
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <FilePicker
                label={t("صورة (اختياري)", "Image (optional)")}
                accept="image/*"
                icon={<ImageIcon className="size-4 shrink-0" />}
                file={draft.image}
                preview
                existingUrl={draft.existingImageUrl}
                onClearExisting={() => onChange({ existingImageUrl: null })}
                onChange={(image) => onChange({ image })}
              />
              <FilePicker
                label={t("مقطع صوتي (اختياري)", "Audio clip (optional)")}
                accept="audio/*"
                icon={<Music className="size-4 shrink-0" />}
                file={draft.audio}
                existingUrl={draft.existingAudioUrl}
                onClearExisting={() => onChange({ existingAudioUrl: null })}
                onChange={(audio) => onChange({ audio })}
              />
            </div>
          </>
        )}
      </Section>

      <Section title={t("سؤال الاختيار من متعدد", "Multiple-choice question")}>
        <label className={labelClass}>
          {t("نص السؤال", "Question text")}<Required />
          <textarea
            dir="auto"
            rows={2}
            value={draft.mcqText}
            onChange={(event) => onChange({ mcqText: event.target.value })}
            className={cn(inputClass, "resize-y")}
          />
          {showError(errors.mcqText)}
        </label>

        <div className={labelClass}>
          {t("الخيارات", "Options")}<Required />
          <span className={hintClass}>{t("اضغط على الدائرة بجانب الإجابة الصحيحة.", "Click the circle next to the correct answer.")}</span>
          <div className="mt-2 flex flex-col gap-2">
            {draft.options.map((option, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`${idPrefix}-correct-answer`}
                  checked={draft.correctIndex === index}
                  onChange={() => onChange({ correctIndex: index })}
                  disabled={!option.trim()}
                  aria-label={t(`الخيار ${index + 1} هو الإجابة الصحيحة`, `Option ${index + 1} is the correct answer`)}
                  className="size-4 shrink-0 cursor-pointer accent-emerald-600 disabled:cursor-not-allowed"
                />
                <input
                  dir="auto"
                  value={option}
                  onChange={(event) =>
                    onChange({
                      options: draft.options.map((o, i) => (i === index ? event.target.value : o)),
                    })
                  }
                  placeholder={t(`الخيار ${index + 1}`, `Option ${index + 1}`)}
                  className={cn(
                    inputClass,
                    "mt-0",
                    draft.correctIndex === index &&
                      "border-emerald-400 bg-emerald-50/60 dark:border-emerald-600 dark:bg-emerald-950/30"
                  )}
                />
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  disabled={draft.options.length <= MIN_OPTIONS}
                  aria-label={t(`حذف الخيار ${index + 1}`, `Delete option ${index + 1}`)}
                  className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-red-600 dark:hover:text-red-300 disabled:invisible dark:hover:bg-zinc-800"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange({ options: [...draft.options, ""] })}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 dark:hover:text-blue-300 dark:text-blue-400"
          >
            <Plus className="size-4" />
            {t("إضافة خيار", "Add an option")}
          </button>
          {showError(errors.options)}
        </div>
      </Section>

      {/* Optional fill-in-the-blank card */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => onChange({ withFib: !draft.withFib })}
          aria-expanded={draft.withFib}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-zinc-700 dark:text-zinc-300"
        >
          <span>
            {t("إضافة سؤال أكمل الفراغ أيضًا", "Also add a fill-in-the-blank question")}
            <span className="ms-1 font-normal text-zinc-500 dark:text-zinc-400">{t("(اختياري)", "(optional)")}</span>
          </span>
          <ChevronDown className={cn("size-4 transition-transform", draft.withFib && "rotate-180")} />
        </button>

        {draft.withFib && (
          <div className="flex flex-col gap-4 border-t border-zinc-100 px-4 pb-4 pt-4 dark:border-zinc-800">
            <label className={labelClass}>
              {t("نص السؤال", "Question text")}<Required />
              <textarea
                dir="auto"
                rows={2}
                value={draft.fibText}
                onChange={(event) => onChange({ fibText: event.target.value })}
                placeholder={t("مثال: عاصمة مصر هي ______", "e.g. The capital of Egypt is ______")}
                className={cn(inputClass, "resize-y")}
              />
              {showError(errors.fibText)}
            </label>

            <div className={labelClass}>
              {t("الإجابات المقبولة", "Accepted answers")}<Required />
              <span className={hintClass}>{t("أضف كل صيغة صحيحة للإجابة.", "Add every correct form of the answer.")}</span>
              <div className="mt-2 flex flex-col gap-2">
                {draft.correctTexts.map((text, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      dir="auto"
                      value={text}
                      onChange={(event) =>
                        onChange({
                          correctTexts: draft.correctTexts.map((t, i) =>
                            i === index ? event.target.value : t
                          ),
                        })
                      }
                      placeholder={t(`الإجابة ${index + 1}`, `Answer ${index + 1}`)}
                      className={cn(inputClass, "mt-0")}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ correctTexts: draft.correctTexts.filter((_, i) => i !== index) })
                      }
                      disabled={draft.correctTexts.length <= 1}
                      aria-label={t(`حذف الإجابة ${index + 1}`, `Delete answer ${index + 1}`)}
                      className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-red-600 dark:hover:text-red-300 disabled:invisible dark:hover:bg-zinc-800"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onChange({ correctTexts: [...draft.correctTexts, ""] })}
                className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 dark:hover:text-blue-300 dark:text-blue-400"
              >
                <Plus className="size-4" />
                {t("إضافة صيغة أخرى", "Add another form")}
              </button>
              {showError(errors.correctTexts)}
            </div>

            <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={draft.caseSensitive}
                onChange={(event) => onChange({ caseSensitive: event.target.checked })}
                className="accent-blue-600"
              />
              {t("مطابقة حالة الأحرف (للإجابات باللغة الإنجليزية)", "Match letter case (for answers in English)")}
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
