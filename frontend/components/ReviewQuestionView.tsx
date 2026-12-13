"use client";

import { AlertCircle, ChevronDown, Trash2 } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { QUESTION_CATEGORIES, toCategoryKey } from "@/app/constants/question.constants";
import {
  hasDraftErrors,
  type QuestionDraft,
  type QuestionDraftErrors,
} from "@/app/lib/question-draft";
import type { ReviewItem } from "@/app/lib/ai-questions-review.store";
import { QuestionFields } from "@/components/QuestionFields";
import { EditableInfoCard } from "@/components/EditableInfoCard";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

const CATEGORY_CHIP: Record<string, string> = {
  basics: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  extra: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300",
  important: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
};

const categoryLabel = (value: string) =>
  QUESTION_CATEGORIES.find((c) => c.value === toCategoryKey(value))?.label ?? value;

// What each validation error is about, for the "missing" note under the card.
const FIELD_LABELS: Record<keyof QuestionDraftErrors, string> = {
  get description() { return tx("الوصف", "Description"); },
  get explanation() { return tx("الشرح", "Explanation"); },
  get mcqText() { return tx("نص السؤال", "Question text"); },
  get options() { return tx("الخيارات والإجابة الصحيحة", "Options and the correct answer"); },
  get fibText() { return tx("سؤال أكمل الفراغ", "Fill-in-the-blank question"); },
  get correctTexts() { return tx("الإجابات المقبولة", "Accepted answers"); },
};

interface ReviewQuestionViewProps {
  item: ReviewItem;
  // 1-based position in the whole batch, and the batch size.
  number: number;
  total: number;
  errors: QuestionDraftErrors;
  editorOpen: boolean;
  disabled?: boolean;
  onToggleEditor: () => void;
  onChange: (patch: Partial<QuestionDraft>) => void;
  onRemove: () => void;
}

// One AI-generated information on the review page, shown as the info card
// the student will meet in the quiz — its title, explanation, image and
// audio edited right on the card. The tab under the card opens the rest:
// the category, the description, and the MCQ / fill-in-the-blank questions
// that help memorise it.
export const ReviewQuestionView = ({
  item,
  number,
  total,
  errors,
  editorOpen,
  disabled,
  onToggleEditor,
  onChange,
  onRemove,
}: ReviewQuestionViewProps) => {
  const { t } = useI18n();
  const { draft } = item;
  const invalid = hasDraftErrors(errors);
  const errorKeys = Object.keys(errors) as (keyof QuestionDraftErrors)[];
  const missing = errorKeys.map((key) => FIELD_LABELS[key]);
  // The explanation is fixed on the card itself; everything else is in the
  // questions under it.
  const needsEditor = errorKeys.some((key) => key !== "explanation");

  return (
    <section
      id={`ai-question-${item.key}`}
      data-review-key={item.key}
      className="scroll-mt-6 flex flex-col gap-4"
    >
      {/* Where we are, and what this question is */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          {t("المعلومة", "Point")} <span className="tabular-nums">{number}</span> {t("من", "of")}{" "}
          <span className="tabular-nums">{total}</span>
        </span>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            CATEGORY_CHIP[draft.category] ?? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          )}
        >
          {categoryLabel(draft.category)}
        </span>
        {item.pageNumber !== null && (
          <span className="text-xs tabular-nums text-zinc-400">{t("صفحة", "Page")} {item.pageNumber}</span>
        )}
        {item.saveError ? (
          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {t("فشل الحفظ", "Saving failed")}
          </span>
        ) : invalid ? (
          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {t("يحتاج تعديل", "Needs editing")}
          </span>
        ) : (
          item.edited && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {t("معدّل", "Edited")}
            </span>
          )
        )}

        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="ms-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
        >
          <Trash2 className="size-3.5" />
          {t("حذف المعلومة", "Delete the point")}
        </button>
      </div>

      {/* The info card */}
      <div className="flex flex-col items-center">
        <EditableInfoCard draft={draft} onChange={onChange} errors={errors} disabled={disabled} />

        {/* The arrow: opens the questions behind this card for editing */}
        <button
          type="button"
          onClick={onToggleEditor}
          aria-expanded={editorOpen}
          className={cn(
            "-mt-4 inline-flex items-center gap-2 rounded-full border bg-white px-5 py-2 text-sm font-semibold shadow-md transition dark:bg-zinc-900",
            needsEditor && !editorOpen
              ? "border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
              : "border-zinc-200 text-blue-700 hover:bg-blue-50 dark:border-zinc-700 dark:text-blue-300 dark:hover:bg-blue-950/40"
          )}
        >
          {editorOpen ? t("إخفاء الأسئلة", "Hide the questions") : t("عرض الأسئلة وتعديلها", "Show and edit the questions")}
          <ChevronDown className={cn("size-4 transition-transform", editorOpen && "rotate-180")} />
        </button>
      </div>

      {(item.saveError || (invalid && !(editorOpen && needsEditor))) && (
        <div className="flex w-full items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p>
            {item.saveError
              ? t(`تعذّر حفظ هذه المعلومة: ${item.saveError}`, `Couldn't save this point: ${item.saveError}`)
              : t(
                  `ينقص هذه المعلومة: ${missing.join("، ")}.${needsEditor ? " افتح الأسئلة لإكمالها." : ""}`,
                  `This point is missing: ${missing.join(", ")}.${needsEditor ? " Open the questions to finish it." : ""}`,
                )}
          </p>
        </div>
      )}

      {editorOpen && (
        <div className="w-full rounded-3xl border border-zinc-200 bg-white p-5 animate-in fade-in slide-in-from-top-2 duration-200 dark:border-zinc-800 dark:bg-zinc-900">
          <fieldset disabled={disabled} className="contents">
            <QuestionFields
              draft={draft}
              onChange={onChange}
              errors={errors}
              // The AI filled these in; point out what's missing right away.
              showErrors
              idPrefix={`ai-${item.key}`}
              // Title, explanation, image and audio are edited on the card.
              infoInCard
            />
          </fieldset>
        </div>
      )}

    </section>
  );
};
