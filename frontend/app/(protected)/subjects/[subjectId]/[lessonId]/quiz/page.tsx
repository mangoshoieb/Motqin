"use client";

import { Suspense, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, RotateCcw, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatReviewDate } from "@/app/lib/review-dates";
import { useRestartRepetition } from "@/app/hooks/useRestartRepetition";
import { getApiErrorMessage } from "@/app/lib/api-error";

import { useLessonSession } from "@/app/hooks/useLessonSession";
import { QuizCard } from "@/components/QuizCard";
import { PresentationCard } from "@/components/PresentationCard";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { SessionSummary } from "@/components/SessionSummary";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LessonProgressBar } from "@/components/LessonProgressBar";
import { toCategoryKey } from "@/app/constants/question.constants";
import { useI18n } from "@/app/hooks/useI18n";

// onNextRound: start over with the round's next batch of questions.
const QuizPageContent = ({ onNextRound }: { onNextRound: () => void }) => {
  const { t } = useI18n();
  const params = useParams();
  const searchParams = useSearchParams();

  const subjectIdSlug = params.subjectId as string;
  const lessonId = params.lessonId as string;
  const lessonHref = `/subjects/${subjectIdSlug}/${lessonId}`;

  // The route segment is a "{id}-{slug}" pair (see the subject page); the
  // spaced-repetition endpoints want the bare numeric id.
  const subjectId = subjectIdSlug.split("-")[0];

  // No type filter any more — the algorithm decides MCQ vs fill-in-the-blank
  // from each question's score, so letting the student pin one would break the
  // graduation rule.
  // A key since Dec 2026; links made before carry the Arabic name.
  const rawCategory = searchParams.get("category");
  const category = toCategoryKey(rawCategory) ?? rawCategory ?? undefined;

  const {
    isLoading,
    error,
    isRepetitionDone,
    currentCard,
    cardKey,
    lessonProgress,
    hasAnswered,
    timing,
    outcome,
    feedback,
    continueCard,
    submitAnswer,
    endSession,
  } = useLessonSession(lessonId, { category, subjectId });

  const [answer, setAnswer] = useState("");
  const queryClient = useQueryClient();
  // The "this review isn't due yet" note, until the student closes it.
  const [earlyNoteClosed, setEarlyNoteClosed] = useState(false);

  // The next batch: drop this one (it's cached for the whole visit), then
  // remount the session so it starts afresh.
  const startNextRound = () => {
    queryClient.removeQueries({ queryKey: ["session-questions", lessonId] });
    onNextRound();
  };
  const restart = useRestartRepetition(lessonId);
  const [confirmEnd, setConfirmEnd] = useState(false);

  // Ending before the session is over keeps only the questions mastered so
  // far — warn first, once there's something to lose.
  const requestEnd = () => {
    if (hasAnswered) setConfirmEnd(true);
    else endSession();
  };

  const endConfirmation = confirmEnd && (
    <ConfirmDialog
      title={t("إنهاء الجلسة الآن؟", "End the session now?")}
      message={t("لم تُكمل الجلسة بعد. إذا أنهيتها الآن فلن يُحفظ تقدمك في المعلومات التي لم تُتقنها، ويُحفظ فقط ما أتقنته.", "You haven't finished the session. If you end it now, your progress on points you haven't mastered won't be saved; only what you mastered is.")}
      confirmLabel={t("إنهاء الجلسة", "End the session")}
      cancelLabel={t("متابعة الجلسة", "Continue the session")}
      onConfirm={() => {
        setConfirmEnd(false);
        endSession();
      }}
      onCancel={() => setConfirmEnd(false)}
    />
  );

  if (error) {
    return (
      <div className="p-10 text-red-600 dark:text-red-400">
        {t("حدث خطأ أثناء تحميل الأسئلة", "Something went wrong while loading the questions")}
      </div>
    );
  }

  // The backend has no unfinished questions left in this repetition.
  if (isRepetitionDone) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center px-6">
        <div className="w-full max-w-md flex flex-col items-center gap-3 rounded-3xl bg-white border border-zinc-200 p-8 text-center dark:bg-zinc-900 dark:border-zinc-800">
          <span className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300">
            <CheckCircle2 className="size-7" />
          </span>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">{t("أحسنت! أنهيت كل المعلومات", "Well done! You finished every point")}</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t("لا توجد معلومات متبقية في هذه الفئة لهذه المراجعة.", "No points are left in this category for this review.")}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={lessonHref}
              className="px-6 py-2.5 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-semibold transition hover:bg-blue-700 dark:hover:bg-blue-800"
            >
              {t("العودة إلى الدرس", "Back to the lesson")}
            </Link>
            {category && (
              <button
                type="button"
                disabled={restart.isPending}
                onClick={() =>
                  restart.mutate(category, {
                    onError: (error) => toast.error(getApiErrorMessage(error)),
                  })
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-zinc-200 text-zinc-700 font-medium transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="size-4" />
                {restart.isPending ? t("جاري إعادة الضبط...", "Resetting...") : t("البدء من جديد", "Start over")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || !currentCard) {
    return (
      <div className="p-10 text-zinc-500 dark:text-zinc-400">
        {t("جاري تحميل الأسئلة...", "Loading the questions...")}
      </div>
    );
  }

  if (currentCard.type === "summary") {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center px-6 py-12">
        {/* A block summary is mid-session, so the escape hatch stays. */}
        {!currentCard.isLastBlock && (
          <div className="w-full max-w-xl flex justify-end mb-4">
            <button
              type="button"
              onClick={requestEnd}
              className="text-sm text-zinc-500 cursor-pointer hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 transition"
            >
              {t("إنهاء الجلسة", "End the session")}
            </button>
          </div>
        )}

        <SessionSummary
          key={cardKey}
          summary={currentCard}
          backHref={lessonHref}
          onContinue={continueCard}
          outcome={outcome}
          onNextRound={startNextRound}
        />
        {endConfirmation}
      </div>
    );
  }

  const handleSubmit = () => {
    if (!answer.trim()) return;
    submitAnswer(answer);
    setAnswer("");
  };

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 px-10 py-12">
      <div className="mx-auto flex flex-col items-center">
        <div className="w-full flex flex-col items-center">
          {/* Taken before its due day: finishing still completes the
              sitting, but the review only counts from that day. */}
          {timing?.isEarly && !earlyNoteClosed && (
            <div className="w-full max-w-2xl mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <CalendarClock className="mt-0.5 size-4 shrink-0" />
              <p className="flex-1 leading-relaxed">
                {timing.dueDate
                  ? t(
                      `هذه المراجعة موعدها ${formatReviewDate(timing.dueDate)}، وإنهاؤها الآن لن يُحسب حتى ذلك اليوم.`,
                      `This review is due ${formatReviewDate(timing.dueDate)}; finishing it now won't count until that day.`,
                    )
                  : t(
                      "هذه المراجعة لم يحن موعدها بعد، وإنهاؤها الآن لن يُحسب حتى ذلك اليوم.",
                      "This review isn't due yet; finishing it now won't count until that day.",
                    )}{" "}
                {t("يمكنك المتابعة للتدرّب.", "You can keep going to practice.")}
              </p>
              <button
                type="button"
                onClick={() => setEarlyNoteClosed(true)}
                aria-label={t("إغلاق", "Close")}
                className="rounded-full p-0.5 text-amber-700 transition hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
              >
                <X className="size-4" />
              </button>
            </div>
          )}

          <div className="w-full max-w-2xl flex items-center gap-4 mb-4">
            {lessonProgress && <LessonProgressBar progress={lessonProgress} />}

            <button
              type="button"
              onClick={requestEnd}
              className="text-sm text-zinc-500 cursor-pointer hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 transition"
            >
              {t("إنهاء الجلسة", "End the session")}
            </button>
          </div>

          {currentCard.type === "info" && <PresentationCard item={currentCard.item} />}

          {(currentCard.type === "test" || currentCard.type === "filler") && (
            <QuizCard
              key={cardKey}
              question={currentCard.item}
              form={currentCard.form}
              answer={answer}
              onAnswerChange={setAnswer}
              onSubmit={handleSubmit}
              isReview={currentCard.type === "filler"}
            />
          )}

          <div className="w-full max-w-2xl flex items-center justify-end mt-6">
            {currentCard.type === "info" ? (
              <button
                type="button"
                onClick={continueCard}
                className="px-6 py-2.5 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-semibold hover:bg-blue-700 dark:hover:bg-blue-500 transition"
              >
                {t("متابعة", "Continue")}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!answer.trim()}
                className="px-6 py-2.5 rounded-full bg-blue-600 dark:bg-blue-700 text-white font-semibold hover:bg-blue-700 dark:hover:bg-blue-500 transition disabled:opacity-40"
              >
                {t("إرسال الإجابة", "Submit the answer")}
              </button>
            )}
          </div>
        </div>
      </div>

      {feedback && <FeedbackBanner correct={feedback.correct} />}
      {endConfirmation}
    </div>
  );
};

const QuizPage = () => {
  const { t } = useI18n();
  // Bumped to start the round's next batch in a fresh session.
  const [round, setRound] = useState(0);

  return (
    <Suspense
      fallback={
        <div className="p-10 text-zinc-500 dark:text-zinc-400">
          {t("جاري تحميل الاختبار...", "Loading the quiz...")}
        </div>
      }
    >
      <QuizPageContent key={round} onNextRound={() => setRound((r) => r + 1)} />
    </Suspense>
  );
};

export default QuizPage;
