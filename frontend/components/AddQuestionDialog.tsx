"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useAddUserQuestion, useUpdateUserQuestion } from "@/app/hooks/useAddQuestion";
import { getApiErrorMessage, getApiErrorStatus } from "@/app/lib/api-error";
import type { QuestionCategoryValue } from "@/app/constants/question.constants";
import {
  emptyQuestionDraft,
  hasDraftErrors,
  informationToDraft,
  questionDraftToInput,
  questionDraftToUpdateInput,
  validateQuestionDraft,
  type QuestionDraft,
} from "@/app/lib/question-draft";
import { QuestionFields } from "@/components/QuestionFields";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

interface AddQuestionDialogProps {
  lessonId: number;
  // The tab the student is on — the category field starts there.
  defaultCategory: QuestionCategoryValue;
  // Appended after the lesson's existing questions.
  displayOrder: number;
  // Start from a filled-in question (e.g. one the AI read from a photo)
  // instead of an empty form.
  initialDraft?: QuestionDraft;
  // Edit mode: a point the student added (PUT, full replace).
  editing?: LessonInformation;
  onCreated: (category: QuestionCategoryValue) => void;
  onCancel: () => void;
}

// Popup for POST /questions/add-user-question: one information row (title,
// description, explanation, optional media) with its MCQ card, and an
// optional fill-in-the-blank card behind a toggle. With `editing`, the same
// form edits the student's own point (PUT /questions/user-question/{id}).
export const AddQuestionDialog = ({
  lessonId,
  defaultCategory,
  displayOrder,
  initialDraft,
  editing,
  onCreated,
  onCancel,
}: AddQuestionDialogProps) => {
  const { t } = useI18n();
  const addQuestion = useAddUserQuestion(String(lessonId));
  const updateQuestion = useUpdateUserQuestion(String(lessonId));
  const isSaving = addQuestion.isPending || updateQuestion.isPending;
  const [draft, setDraft] = useState<QuestionDraft>(
    () =>
      (editing && informationToDraft(editing)) ?? initialDraft ?? emptyQuestionDraft(defaultCategory)
  );
  // Errors only show once the student has tried to submit — or right away
  // for a prefilled draft, so whatever the AI left out stands out.
  const [submitted, setSubmitted] = useState(!!initialDraft || !!editing);

  const errors = validateQuestionDraft(draft);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (hasDraftErrors(errors) || isSaving) return;

    if (editing) {
      updateQuestion.mutate(
        {
          id: editing.informationID,
          input: questionDraftToUpdateInput(draft, lessonId, editing.displayOrder),
        },
        {
          onSuccess: () => {
            toastSuccess("تم تعديل المعلومة", "Point updated");
            onCreated(draft.category);
          },
          onError: (error) => {
            // → deleted elsewhere (or not theirs): close, the list refetches
            if (getApiErrorStatus(error) === 404) {
              toast.error(t("هذه المعلومة لم تعد موجودة", "This point no longer exists"));
              onCancel();
              return;
            }
            toast.error(getApiErrorMessage(error));
          },
        }
      );
      return;
    }

    addQuestion.mutate(questionDraftToInput(draft, lessonId, displayOrder), {
      onSuccess: () => {
        toastSuccess("تمت إضافة المعلومة", "Point added");
        onCreated(draft.category);
      },
      onError: (error) => toast.error(getApiErrorMessage(error)),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={onCancel}
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {editing
              ? t("تعديل المعلومة", "Edit point")
              : initialDraft
                ? t("راجع المعلومة قبل الحفظ", "Review the point before saving")
                : t("إضافة معلومة", "Add a point")}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t("إغلاق", "Close")}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5">
          <QuestionFields
            draft={draft}
            onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            errors={errors}
            showErrors={submitted}
            idPrefix="add-question"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 border-t border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-zinc-200 px-5 py-2.5 text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t("إلغاء", "Cancel")}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="flex-1 rounded-full bg-blue-600 dark:bg-blue-700 px-5 py-2.5 font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editing
              ? isSaving
                ? t("جاري الحفظ...", "Saving...")
                : t("حفظ", "Save")
              : isSaving
                ? t("جاري الإضافة...", "Adding...")
                : t("إضافة المعلومة", "Add the point")}
          </button>
        </div>
      </form>
    </div>
  );
};
