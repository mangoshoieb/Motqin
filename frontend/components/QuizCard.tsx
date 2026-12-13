"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

interface QuizCardProps {
  // Shared, form-independent part: the info shown on the flip side.
  question: SessionItemPayload;
  // The form this showing uses — MCQ or fill-in-the-blank, decided by the
  // question's score when the card was built.
  form: SessionItemForm;
  answer: string;
  onAnswerChange: (value: string) => void;
  // Enter in the fill-in-the-blank field submits, as on mobile.
  onSubmit?: () => void;
  // §1/§6.3 — a Filler card reviews an already-finished question; answering
  // it never changes score or un-finishes the question.
  isReview?: boolean;
}

// Renders a fill-in-the-blank prompt with each run of underscores drawn as
// a visual blank, so it reads as a sentence to complete (mobile _FibPrompt).
const FibPrompt = ({ text }: { text: string }) => {
  const parts = text.split(/_{2,}/);
  if (parts.length < 2) return <>{text}</>;

  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className="inline-block w-18 mx-1 align-baseline border-b-2 border-blue-600 dark:border-blue-400" />
          )}
        </span>
      ))}
    </>
  );
};

const typeLabels: Record<string, string> = {
  get MultipleChoiceQuestion() { return tx("اختيار من متعدد", "Multiple choice"); },
  get FillInTheBlankQuestion() { return tx("أكمل الفراغ", "Fill in the blank"); },
};

export const QuizCard = ({
  question,
  form,
  answer,
  onAnswerChange,
  onSubmit,
  isReview = false,
}: QuizCardProps) => {
  const { t } = useI18n();
  const [isFlipped, setIsFlipped] = useState(false);

  const options = (form.answerOptions ?? []).map((o) => o.trim()).filter(Boolean);

  const hasInfo = Boolean(question.description || question.imageUrl || question.audioUrl);

  return (
    <div className="w-full max-w-2xl" style={{ perspective: "1200px" }}>
      <div
        className={cn(
          "grid w-full transition-transform duration-500",
          isFlipped && "[transform:rotateY(180deg)]"
        )}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Front — question + answer input. Both faces share the same grid
            cell (col-start-1 row-start-1) so the container auto-sizes to
            whichever face is taller, instead of a fixed height that made
            questions with more options overflow past the card border. */}
        <div
          className="col-start-1 row-start-1 flex flex-col rounded-3xl bg-white border border-zinc-200 p-6 max-h-[75vh] overflow-y-auto scrollbar-none dark:bg-zinc-900 dark:border-zinc-800"
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {typeLabels[form.questionType] ?? form.questionType}
              </span>
              {isReview && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {t("مراجعة", "Review")}
                </span>
              )}
            </div>

            {hasInfo && (
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                title={t("عرض المعلومات المساعدة", "Show the helper points")}
                className="flex items-center justify-center size-9 rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-blue-600 transition dark:hover:bg-zinc-800 dark:hover:text-blue-400 shrink-0"
              >
                <Eye className="size-5" />
              </button>
            )}
          </div>

          <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-6" dir="auto">
            {form.questionType === "FillInTheBlankQuestion" ? (
              <FibPrompt text={form.questionText} />
            ) : (
              form.questionText
            )}
          </p>

          <div className="flex-1 flex flex-col gap-3">
            {form.questionType === "MultipleChoiceQuestion" ? (
              options.map((option) => (
                <button
                  key={option}
                  type="button"
                  dir="auto"
                  onClick={() => onAnswerChange(option)}
                  className={cn(
                    "text-start px-4 py-3 rounded-xl border transition",
                    answer === option
                      ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-500"
                      : "border-zinc-200 text-zinc-700 hover:border-blue-300 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-blue-500"
                  )}
                >
                  {option}
                </button>
              ))
            ) : (
              <input
                type="text"
                dir="auto"
                value={answer}
                onChange={(e) => onAnswerChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && answer.trim()) onSubmit?.();
                }}
                autoFocus
                placeholder={t("اكتب إجابتك هنا", "Type your answer here")}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500"
              />
            )}
          </div>
        </div>

        {/* Back — supporting info: text, image, audio */}
        <div
          className="col-start-1 row-start-1 flex flex-col rounded-3xl bg-white border border-zinc-200 p-6 max-h-[75vh] overflow-y-auto scrollbar-none dark:bg-zinc-900 dark:border-zinc-800"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <div className="flex items-start justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t("معلومات مساعدة", "Helper points")}
            </h3>

            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              title={t("العودة إلى المعلومة", "Back to the point")}
              className="flex items-center justify-center size-9 rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-blue-600 transition dark:hover:bg-zinc-800 dark:hover:text-blue-400 shrink-0"
            >
              <EyeOff className="size-5" />
            </button>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            {question.description && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400" dir="auto">
                {question.description}
              </p>
            )}

            {question.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={question.imageUrl}
                alt=""
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 object-cover"
              />
            )}

            {question.audioUrl && <audio controls src={question.audioUrl} className="w-full" />}

            {!hasInfo && (
              <p className="text-sm text-zinc-400 dark:text-zinc-500">
                {t("لا توجد معلومات إضافية لهذا السؤال", "No extra points for this question")}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
