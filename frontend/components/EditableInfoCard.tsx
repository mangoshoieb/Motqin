"use client";

import { useState, type ChangeEvent } from "react";
import { ImagePlus, Maximize2, Music, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { cn } from "@/app/lib/utils";
import type { QuestionDraft, QuestionDraftErrors } from "@/app/lib/question-draft";
import { useImagePreview } from "@/components/QuestionFields";
import { ImageLightbox } from "@/components/ImageLightbox";
import { useI18n } from "@/app/hooks/useI18n";

// Text that reads like the card's own text until it's clicked: no border at
// rest, a soft background on hover, a ring while editing. Grows with its
// content.
const inlineTextClass =
  "w-full resize-none rounded-lg bg-transparent px-2 py-1 -mx-2 outline-none transition field-sizing-content placeholder:text-zinc-400 hover:bg-zinc-50 focus:bg-zinc-50 focus:ring-2 focus:ring-blue-500/30 dark:placeholder:text-zinc-500 dark:hover:bg-zinc-800/60 dark:focus:bg-zinc-800/60";

const mediaButtonClass =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-white hover:text-zinc-900 dark:bg-zinc-900/95 dark:text-zinc-200 dark:ring-zinc-700 dark:hover:bg-zinc-900";

const addMediaClass =
  "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-4 py-3 text-sm font-medium text-zinc-500 transition hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-700 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-blue-500/60 dark:hover:bg-blue-950/20 dark:hover:text-blue-300";

// A hidden file input inside a label, so the label is the button.
const pickFile =
  (onPick: (file: File) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onPick(file);
    event.target.value = "";
  };

interface EditableInfoCardProps {
  draft: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  errors: QuestionDraftErrors;
  disabled?: boolean;
}

// The info card as the quiz shows it (معلومة badge, title, explanation, full
// image, audio), edited in place: the texts are typed into directly, the
// image changes or goes from its own corner, and audio is added at the end.
export const EditableInfoCard = ({ draft, onChange, errors, disabled }: EditableInfoCardProps) => {
  const { t } = useI18n();
  const imageUrl = useImagePreview(draft.image);
  const audioUrl = useImagePreview(draft.audio);
  const [enlarged, setEnlarged] = useState(false);

  return (
    <fieldset
      disabled={disabled}
      className="flex w-full flex-col rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {t("معلومة", "Point")}
        </span>
        <span className="flex items-center gap-1 text-[11px] text-zinc-400">
          <Pencil className="size-3" />
          {t("اضغط على أي نص لتعديله", "Click any text to edit it")}
        </span>
      </div>

      <textarea
        dir="auto"
        rows={1}
        value={draft.title}
        onChange={(event) => onChange({ title: event.target.value })}
        placeholder={t("أضف عنوانًا للمعلومة (اختياري)", "Add a title for the point (optional)")}
        aria-label={t("عنوان المعلومة", "Point title")}
        className={cn(inlineTextClass, "mb-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100")}
      />

      <textarea
        dir="auto"
        rows={2}
        value={draft.explanation}
        onChange={(event) => onChange({ explanation: event.target.value })}
        placeholder={t("اكتب شرح المعلومة هنا", "Write the point's explanation here")}
        aria-label={t("شرح المعلومة", "Point explanation")}
        aria-invalid={!!errors.explanation}
        className={cn(
          inlineTextClass,
          "mb-4 whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400",
          errors.explanation && "bg-red-50/60 ring-2 ring-red-300 dark:bg-red-950/20 dark:ring-red-900"
        )}
      />

      {/* Image: shown whole, changed or removed from its corner */}
      {imageUrl ? (
        <div className="group relative mb-4 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            aria-label={t("عرض الصورة بحجم كبير", "View the image full size")}
            className="block w-full cursor-zoom-in"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
            <img src={imageUrl} alt="" className="w-full object-cover" />
          </button>
          <div className="absolute end-2 top-2 flex items-center gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <button type="button" onClick={() => setEnlarged(true)} className={mediaButtonClass}>
              <Maximize2 className="size-3.5" />
              {t("تكبير", "Enlarge")}
            </button>
            <label className={mediaButtonClass}>
              <RefreshCw className="size-3.5" />
              {t("تغيير", "Change")}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={pickFile((image) => onChange({ image }))}
              />
            </label>
            <button
              type="button"
              onClick={() => onChange({ image: null })}
              className={cn(mediaButtonClass, "hover:text-red-600 dark:hover:text-red-300")}
            >
              <Trash2 className="size-3.5" />
              {t("إزالة", "Remove")}
            </button>
          </div>
          {enlarged && (
            <ImageLightbox src={imageUrl} caption={draft.image?.name} onClose={() => setEnlarged(false)} />
          )}
        </div>
      ) : (
        <label className={cn(addMediaClass, "mb-3")}>
          <ImagePlus className="size-4" />
          {t("إضافة صورة", "Add an image")}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={pickFile((image) => onChange({ image }))}
          />
        </label>
      )}

      {/* Audio, at the end of the card */}
      {audioUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <audio controls src={audioUrl} className="min-w-0 flex-1" />
          <label className={mediaButtonClass}>
            <RefreshCw className="size-3.5" />
            {t("تغيير", "Change")}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={pickFile((audio) => onChange({ audio }))}
            />
          </label>
          <button
            type="button"
            onClick={() => onChange({ audio: null })}
            className={cn(mediaButtonClass, "hover:text-red-600 dark:hover:text-red-300")}
          >
            <Trash2 className="size-3.5" />
            {t("إزالة", "Remove")}
          </button>
        </div>
      ) : (
        <label className={addMediaClass}>
          <Music className="size-4" />
          {t("إضافة مقطع صوتي", "Add an audio clip")}
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={pickFile((audio) => onChange({ audio }))}
          />
        </label>
      )}
    </fieldset>
  );
};
