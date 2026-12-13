"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";

import { useGetLessons } from "@/app/hooks/useGetLessons";
import { lessonInformationKey } from "@/app/hooks/useGetLessonInformation";
import { useUnsavedChangesGuard } from "@/app/hooks/useUnsavedChangesGuard";
import { useAiQuestionsReviewStore } from "@/app/lib/ai-questions-review.store";
import {
  hasDraftErrors,
  questionDraftToInput,
  validateQuestionDraft,
  type QuestionDraftErrors,
} from "@/app/lib/question-draft";
import { questionService } from "@/app/services/question.service";
import { getApiErrorMessage } from "@/app/lib/api-error";
import { cn } from "@/app/lib/utils";
import { informationPhrase } from "@/app/lib/review-dates";
import {
  QUESTION_CATEGORIES,
  type QuestionCategoryValue,
} from "@/app/constants/question.constants";
import { ReviewQuestionView } from "@/components/ReviewQuestionView";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useI18n } from "@/app/hooks/useI18n";
import { isEnglish } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

type Filter = "all" | "invalid" | QuestionCategoryValue;

// "معلومة واحدة / معلومتان / 3 معلومات / 24 معلومة"
const questionsCount = informationPhrase;

// Temporary page for AI-generated questions: the student checks and edits
// them here, and only "save" writes them — one add-user-question call each.
// Every question is listed as the info card the quiz will show; a sticky
// navigator beside the list (on the left) jumps to any of them and follows
// the one being read.
// The batch lives in memory (useAiQuestionsReviewStore), so this page is
// guarded against leaving while it still holds unsaved questions.
const ReviewAiQuestionsPage = () => {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const subjectIdSlug = params.subjectId as string;
  const subjectId = subjectIdSlug.split("-")[0];
  const lessonId = params.lessonId as string;
  const lessonHref = `/subjects/${subjectIdSlug}/${lessonId}`;

  const { data: lessonsData } = useGetLessons(subjectId);
  const lessonTitle = lessonsData?.lessons?.find((l) => String(l.lessonId) === lessonId)?.title;

  const storeLessonId = useAiQuestionsReviewStore((s) => s.lessonId);
  const storeItems = useAiQuestionsReviewStore((s) => s.items);
  const { updateDraft, remove, insert, setSaveError, clear } = useAiQuestionsReviewStore.getState();
  // A batch for another lesson isn't this page's to show.
  const items = useMemo(
    () => (storeLessonId === Number(lessonId) ? storeItems : []),
    [storeLessonId, storeItems, lessonId]
  );

  // Until the student picks a filter, show the essential informations
  // (أساسيات) — or all of them when the AI found none of those. Derived
  // rather than set once, so it holds whenever the batch arrives.
  const [chosenFilter, setFilter] = useState<Filter | null>(null);
  const filter: Filter =
    chosenFilter ??
    (items.some((item) => item.draft.category === QUESTION_CATEGORIES[0].value)
      ? QUESTION_CATEGORIES[0].value
      : "all");
  // The card being read (followed while scrolling, or the last one jumped
  // to), and which cards have their editor open.
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [openEditors, setOpenEditors] = useState<Set<string>>(new Set());
  const navRef = useRef<HTMLDivElement>(null);
  const navItemRefs = useRef(new Map<string, HTMLButtonElement>());
  // While a jump's smooth scroll runs, the cards it passes shouldn't steal
  // the highlight.
  const followPausedUntil = useRef(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Set on the way out, so the emptied batch doesn't flash the empty state.
  const [isLeaving, setIsLeaving] = useState(false);
  const isSaving = progress !== null;

  const { pendingHref, confirmLeave, cancelLeave } = useUnsavedChangesGuard(items.length > 0);

  const errorsByKey = useMemo(() => {
    const map = new Map<string, QuestionDraftErrors>();
    items.forEach((item) => map.set(item.key, validateQuestionDraft(item.draft)));
    return map;
  }, [items]);
  const isInvalid = (key: string) => hasDraftErrors(errorsByKey.get(key) ?? {});
  const invalidCount = items.filter((item) => isInvalid(item.key)).length;

  // Numbered with the AI's displayOrder when it gave one, else by position.
  // Grouped by category (أساسي، إضافية، متقدم), each group in the AI's
  // displayOrder (the store keeps that order), and numbered 1…n within its
  // category — "المعلومة 5 من 17" counts the informations of that category.
  const { ordered, numberByKey, categoryTotals } = useMemo(() => {
    const rank = (category: string) => {
      const index = QUESTION_CATEGORIES.findIndex((c) => c.value === category);
      return index < 0 ? QUESTION_CATEGORIES.length : index;
    };
    const sorted = items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => rank(a.item.draft.category) - rank(b.item.draft.category) || a.index - b.index)
      .map(({ item }) => item);
    const numbers = new Map<string, number>();
    const totals = new Map<string, number>();
    for (const item of sorted) {
      const n = (totals.get(item.draft.category) ?? 0) + 1;
      totals.set(item.draft.category, n);
      numbers.set(item.key, n);
    }
    return { ordered: sorted, numberByKey: numbers, categoryTotals: totals };
  }, [items]);
  const visible = ordered.filter((item) =>
    filter === "all"
      ? true
      : filter === "invalid"
        ? isInvalid(item.key) || !!item.saveError
        : item.draft.category === filter
  );

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: t("الكل", "All"), count: items.length },
    ...QUESTION_CATEGORIES.map((c) => ({
      value: c.value,
      label: c.label,
      count: items.filter((item) => item.draft.category === c.value).length,
    })),
  ];

  const active = visible.find((item) => item.key === activeKey) ?? visible[0];
  const activeIndex = active ? visible.indexOf(active) : -1;

  const toggleEditor = (key: string, open?: boolean) =>
    setOpenEditors((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(key)) next.add(key);
      else next.delete(key);
      return next;
    });

  // Scroll a card to the top, optionally opening its editor.
  const scrollToCard = (key: string, options?: { openEditor?: boolean }) => {
    setActiveKey(key);
    if (options?.openEditor) toggleEditor(key, true);
    followPausedUntil.current = Date.now() + 800;
    requestAnimationFrame(() =>
      document
        .getElementById(`ai-question-${key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };

  // Follow the card being read: the one crossing a band near the top of
  // the screen.
  const visibleKeys = visible.map((item) => item.key).join(",");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < followPausedUntil.current) return;
        const entry = entries.find((e) => e.isIntersecting);
        const key = entry?.target.getAttribute("data-review-key");
        if (key) setActiveKey(key);
      },
      { rootMargin: "-25% 0px -65% 0px" }
    );
    document.querySelectorAll("[data-review-key]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [visibleKeys]);

  // Keep the highlighted row in sight inside the navigator — scrolling the
  // navigator only, never the page.
  useEffect(() => {
    const nav = navRef.current;
    const row = active && navItemRefs.current.get(active.key);
    if (!nav || !row) return;
    const navBox = nav.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (getComputedStyle(nav).flexDirection === "column") {
      if (rowBox.top < navBox.top || rowBox.bottom > navBox.bottom) {
        nav.scrollBy({ top: rowBox.top - navBox.top - navBox.height / 2 + rowBox.height / 2, behavior: "smooth" });
      }
    } else if (rowBox.left < navBox.left || rowBox.right > navBox.right) {
      nav.scrollBy({ left: rowBox.left - navBox.left - navBox.width / 2 + rowBox.width / 2, behavior: "smooth" });
    }
  }, [active]);

  // Left / right arrow keys jump to the next / previous card (in RTL, left
  // is next), except while typing in a field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      // The arrow pointing toward the reading direction's end goes forward.
      const forward = isEnglish() ? "ArrowRight" : "ArrowLeft";
      const back = isEnglish() ? "ArrowLeft" : "ArrowRight";
      const step = event.key === forward ? 1 : event.key === back ? -1 : 0;
      const neighbour = step ? visible[activeIndex + step] : undefined;
      if (!neighbour) return;
      event.preventDefault();
      scrollToCard(neighbour.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleRemove = (key: string) => {
    const index = visible.findIndex((item) => item.key === key);
    const neighbour = visible[index + 1] ?? visible[index - 1];
    const removed = remove(key);
    if (!removed) return;
    if (key === activeKey) setActiveKey(neighbour?.key ?? null);
    toast(t("تم حذف المعلومة", "Point deleted"), {
      action: {
        label: t("تراجع", "Undo"),
        onClick: () => {
          insert(removed.item, removed.index);
          scrollToCard(removed.item.key);
        },
      },
    });
  };

  // The number badge in a navigator row, by status.
  const badgeClass = (item: (typeof items)[number], isActive: boolean) =>
    isActive
      ? "border-blue-600 bg-blue-600 text-white dark:border-blue-700 dark:bg-blue-700"
      : item.saveError || isInvalid(item.key)
        ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        : item.edited
          ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
          : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300";

  const discardAndLeave = (href: string) => {
    setIsLeaving(true);
    clear();
    router.push(href);
  };

  const handleSave = async () => {
    if (isSaving) return;

    if (invalidCount > 0) {
      const first = ordered.find((item) => isInvalid(item.key));
      setFilter("all");
      if (first) scrollToCard(first.key, { openEditor: true });
      toast.error(t(`${questionsCount(invalidCount)} بحاجة إلى تعديل قبل الحفظ.`, `${questionsCount(invalidCount)} need edits before saving.`));
      return;
    }

    const queue = [...items];
    setProgress({ done: 0, total: queue.length });

    // New questions go after whatever the lesson already has — re-read so a
    // retry after a partial save continues from the ones that made it.
    let lastOrder = 0;
    try {
      const existing = await questionService.getAllCustomizedInformation(lessonId);
      lastOrder = existing.reduce((max, q) => Math.max(max, q.displayOrder), 0);
    } catch {
      // Fall back to 0: the order is a nicety, not worth blocking the save.
    }

    let failed = 0;
    for (const [index, item] of queue.entries()) {
      try {
        await questionService.addUserQuestion(
          questionDraftToInput(item.draft, Number(lessonId), lastOrder + index + 1)
        );
        // Saved ones leave the list, so a retry never sends them twice.
        remove(item.key);
      } catch (error) {
        failed++;
        setSaveError(item.key, getApiErrorMessage(error));
      }
      setProgress({ done: index + 1, total: queue.length });
    }

    queryClient.invalidateQueries({ queryKey: lessonInformationKey(lessonId) });
    setProgress(null);

    if (failed === 0) {
      toastSuccess(`تم حفظ ${questionsCount(queue.length)}`, `Saved ${questionsCount(queue.length)}`);
      discardAndLeave(lessonHref);
    } else {
      setFilter("invalid");
      toast.error(
        t(`تعذّر حفظ ${questionsCount(failed)} من ${queue.length}. راجعها وأعد المحاولة.`, `Couldn't save ${questionsCount(failed)} of ${queue.length}. Check them and try again.`)
      );
    }
  };

  if (isLeaving) {
    return <div className="min-h-screen bg-zinc-100 p-10 text-zinc-500 dark:bg-zinc-950">{t("جاري العودة إلى الدرس...", "Going back to the lesson...")}</div>;
  }

  if (items.length === 0 && !isSaving) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-100 px-6 text-center dark:bg-zinc-950">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
          <Sparkles className="size-6" />
        </span>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">{t("لا توجد معلومات للمراجعة", "No points to review")}</h1>
        <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
          {t("المعلومات المولّدة تبقى هنا حتى تحفظها فقط، وقد أُغلقت الصفحة أو حُدّثت قبل الحفظ. يمكنك توليدها مرة أخرى من صفحة الدرس.", "Generated points only stay here until you save them, and the page was closed or refreshed before saving. You can generate them again from the lesson page.")}
        </p>
        <Link
          href={lessonHref}
          className="rounded-full bg-blue-600 dark:bg-blue-700 px-6 py-2.5 font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800"
        >
          {t("العودة إلى الدرس", "Back to the lesson")}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-blue-950 dark:text-blue-100">
              <Sparkles className="size-6 text-indigo-500 dark:text-indigo-400" />
              {t("مراجعة المعلومات المولّدة", "Review the generated points")}
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {lessonTitle && <>{t("درس:", "Lesson:")} {lessonTitle} · </>}
              {questionsCount(items.length)}
              {invalidCount > 0 && (
                <span className="text-red-600 dark:text-red-400">
                  {" "}· {questionsCount(invalidCount)} {t("بحاجة إلى تعديل", "need edits")}
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {t("هكذا ستظهر كل معلومة في جلسة المراجعة. مرّر بين البطاقات أو انتقل إلى أي معلومة من القائمة، وعدّل أي نص فيها مباشرة، وافتح الأسئلة تحت أي بطاقة لتعديلها، ثم احفظ لتُضاف إلى الدرس.", "This is how each point will look in a review session. Scroll through the cards or jump to any point from the list, edit any text right in place, open the questions under any card to edit them, then save to add them to the lesson.")}
            </p>
          </div>

        </div>

        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8">
          {/* Every question, as its info card */}
          <div className="flex flex-col gap-12 pb-8">
            {visible.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                {t("لا توجد معلومات في هذا التصنيف.", "No points in this category.")}
              </p>
            ) : (
              visible.map((item) => (
                <ReviewQuestionView
                  key={item.key}
                  item={item}
                  number={numberByKey.get(item.key) ?? 0}
                  total={categoryTotals.get(item.draft.category) ?? items.length}
                  errors={errorsByKey.get(item.key) ?? {}}
                  editorOpen={openEditors.has(item.key)}
                  disabled={isSaving}
                  onToggleEditor={() => toggleEditor(item.key)}
                  onChange={(patch) => updateDraft(item.key, patch)}
                  onRemove={() => handleRemove(item.key)}
                />
              ))
            )}
          </div>

          {/* Navigator — on the left beside the list (a strip on top on
              phones), sticking while the list scrolls */}
          <aside className="order-first sticky top-0 z-20 -mx-4 flex flex-col gap-3 border-b border-zinc-200 bg-zinc-100/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:order-none lg:top-6 lg:mx-0 lg:max-h-[calc(100vh-8rem)] lg:rounded-2xl lg:border lg:bg-white lg:p-4 lg:backdrop-blur-none dark:border-zinc-800 dark:bg-zinc-950/95 lg:dark:bg-zinc-900">
            {/* Category filters: one row of equal segments, never wrapping */}
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-zinc-200/60 p-1 dark:bg-zinc-800/80">
              {filters.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={cn(
                    "flex min-w-0 flex-col items-center rounded-lg px-1 py-1 text-xs font-medium leading-tight transition",
                    filter === f.value
                      ? "bg-blue-600 text-white shadow-sm dark:bg-blue-700"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  )}
                >
                  <span className="w-full truncate text-center">{f.label}</span>
                  <span className="tabular-nums opacity-80">{f.count}</span>
                </button>
              ))}
            </div>
            {(invalidCount > 0 || filter === "invalid") && (
                <button
                  type="button"
                  onClick={() => setFilter("invalid")}
                  className={cn(
                    "w-full rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                    filter === "invalid"
                      ? "border-red-600 bg-red-600 dark:bg-red-700 text-white"
                      : "border-red-200 bg-white text-red-600 hover:border-red-400 dark:border-red-900 dark:bg-zinc-900 dark:text-red-400"
                  )}
                >
                  {t("تحتاج تعديل", "Need edits")}{" "}
                  <span className="tabular-nums opacity-80">
                    {items.filter((item) => isInvalid(item.key) || item.saveError).length}
                  </span>
                </button>
            )}

            <div
              ref={navRef}
              role="tablist"
              aria-label={t("المعلومات", "Points")}
              aria-orientation="vertical"
              className="flex gap-1.5 overflow-x-auto pb-1 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pb-0"
            >
              {visible.map((item) => {
                const isActive = item.key === active?.key;
                const title = item.draft.title.trim() || item.draft.mcqText.trim() || t("معلومة بدون عنوان", "Untitled point");
                return (
                  <button
                    key={item.key}
                    ref={(el) => {
                      if (el) navItemRefs.current.set(item.key, el);
                      else navItemRefs.current.delete(item.key);
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => scrollToCard(item.key)}
                    title={title}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-lg text-start transition lg:w-full lg:px-2 lg:py-1.5",
                      isActive
                        ? "lg:bg-blue-50 dark:lg:bg-blue-950/40"
                        : "lg:hover:bg-zinc-100 dark:lg:hover:bg-zinc-800"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border px-2 text-sm font-semibold tabular-nums lg:h-7 lg:min-w-7 lg:px-1.5 lg:text-xs",
                        badgeClass(item, isActive)
                      )}
                    >
                      {numberByKey.get(item.key)}
                    </span>
                    <span
                      className={cn(
                        "hidden min-w-0 flex-1 truncate text-sm lg:block",
                        isActive ? "font-semibold text-blue-800 dark:text-blue-300" : "text-zinc-700 dark:text-zinc-300"
                      )}
                      dir="auto"
                    >
                      {title}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 lg:border-t lg:border-zinc-100 lg:pt-3 dark:lg:border-zinc-800">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm border border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40" />
                {t("يحتاج تعديل", "Needs edits")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm border border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40" />
                {t("معدّل", "Edited")}
              </span>
              <span className="hidden lg:inline">{t("الأسهم ← → للتنقل", "Arrow keys ← → to move")}</span>
            </div>
          </aside>
        </div>
      </div>

      {/* Save / cancel */}
      <div className="sticky bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <div className="min-w-0 flex-1 text-sm text-zinc-500 dark:text-zinc-400">
            {progress ? (
              <div>
                <p>
                  {t(`جاري الحفظ ${progress.done} من ${progress.total}...`, `Saving ${progress.done} of ${progress.total}...`)}
                </p>
                <div className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-700 transition-[width]"
                    style={{ width: `${(progress.done / progress.total) * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <p>{t(`ستُضاف ${questionsCount(items.length)} إلى الدرس.`, `${questionsCount(items.length)} will be added to the lesson.`)}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            disabled={isSaving}
            className="rounded-full border border-zinc-200 px-6 py-2.5 text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t("إلغاء", "Cancel")}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="rounded-full bg-blue-600 dark:bg-blue-700 px-6 py-2.5 font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:opacity-60"
          >
            {isSaving
              ? t("جاري الحفظ...", "Saving...")
              : items.some((item) => item.saveError)
                ? t("إعادة المحاولة", "Try again")
                : t(`حفظ ${questionsCount(items.length)}`, `Save ${questionsCount(items.length)}`)}
          </button>
        </div>
      </div>

      {confirmCancel && (
        <ConfirmDialog
          title={t("تجاهل المعلومات المولّدة؟", "Discard the generated points?")}
          message={t("لن تُحفظ هذه المعلومات وأسئلتها، وستحتاج إلى توليدها من جديد إذا أردتها لاحقًا.", "These points and their questions won't be saved, and you'll need to generate them again if you want them later.")}
          confirmLabel={t("تجاهل", "Discard")}
          cancelLabel={t("متابعة المراجعة", "Keep reviewing")}
          onConfirm={() => discardAndLeave(lessonHref)}
          onCancel={() => setConfirmCancel(false)}
        />
      )}

      {pendingHref && (
        <ConfirmDialog
          title={t("مغادرة دون حفظ؟", "Leave without saving?")}
          message={t("المعلومات المولّدة لم تُحفظ بعد، وستفقدها إذا غادرت هذه الصفحة.", "The generated points aren't saved yet, and you'll lose them if you leave this page.")}
          confirmLabel={t("مغادرة", "Leave")}
          cancelLabel={t("البقاء", "Stay")}
          onConfirm={() => {
            setIsLeaving(true);
            clear();
            confirmLeave();
          }}
          onCancel={cancelLeave}
        />
      )}
    </div>
  );
};

export default ReviewAiQuestionsPage;
