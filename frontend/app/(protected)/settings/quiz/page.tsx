"use client";

import { useState } from "react";
import Link from "next/link";
import { BrainCircuit, Info, Layers, Lock, Plus, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import { toastApiError } from "@/app/lib/api-error";
import {
  useClearDefaultIntervals,
  useClearSubjectIntervals,
  useRepetitionIntervals,
  useSetDefaultIntervals,
  useSetSubjectIntervals,
} from "@/app/hooks/useRepetitionIntervals";
import { useGetSubjects } from "@/app/hooks/useGetSubjects";
import { useUnsavedChangesGuard } from "@/app/hooks/useUnsavedChangesGuard";
import {
  IntervalsEditor,
  formatDayCount,
  intervalsError,
  sameIntervals,
} from "@/components/Settings/Motqin/IntervalsEditor";
import { UnsavedChangesDialog } from "@/components/Settings/UnsavedChangesDialog";
import { ConfirmDialog } from "@/components/ExecutionBoard/ConfirmDialog";
import { useI18n } from "@/app/hooks/useI18n";
import { tx, isEnglish } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

const DEFAULT_KEY = "default";
const subjectKey = (subjectId: number) => `subject:${subjectId}`;

const listLabel = (intervals: number[]) => intervals.join(tx("، ", ", "));

const formatReviewCount = (count: number) => {
  if (isEnglish()) return count === 1 ? "1 review" : `${count} reviews`;
  if (count === 1) return "مراجعة واحدة"; // i18n-ok
  if (count === 2) return "مراجعتان"; // i18n-ok
  if (count >= 3 && count <= 10) return `${count} مراجعات`; // i18n-ok
  return `${count} مراجعة`; // i18n-ok
};

// What a pending confirmation would undo.
type PendingReset = { kind: "default" } | { kind: "subject"; subjectId: number; subjectName: string };

function Badge({ tone, children }: { tone: "custom" | "system" | "new" | "inactive"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
        tone === "custom" && "bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
        tone === "system" && "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
        tone === "new" && "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
        tone === "inactive" && "bg-zinc-100 text-zinc-500 line-through decoration-zinc-400/60 dark:bg-zinc-800 dark:text-zinc-400",
      )}
    >
      {children}
    </span>
  );
}

// Save / undo for one list, plus whatever else that list can do.
function CardActions({
  dirty,
  error,
  saving,
  locked = false,
  onSave,
  onUndo,
  children,
}: {
  dirty: boolean;
  error: string | null;
  saving: boolean;
  // The plan doesn't include custom intervals — the server refuses saves.
  locked?: boolean;
  onSave: () => void;
  onUndo: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
      <button
        type="button"
        onClick={onSave}
        disabled={locked || !dirty || !!error || saving}
        title={locked ? t("باقتك لا تشمل الفترات المخصصة", "Your plan doesn't include custom intervals") : !dirty ? t("لا توجد تغييرات لحفظها", "No changes to save") : error ?? undefined}
        className="flex items-center gap-1.5 rounded-full bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Save size={15} />
        {saving ? t("جاري الحفظ...", "Saving...") : t("حفظ", "Save")}
      </button>
      {dirty && (
        <button
          type="button"
          onClick={onUndo}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Undo2 size={15} />
          {t("تراجع", "Undo")}
        </button>
      )}
      {error && dirty && <span className="text-xs font-medium text-red-600 dark:text-red-400">{error}</span>}
      <div className="ms-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

const MotqinSettingsPage = () => {
  const { t } = useI18n();
  const { data, isLoading, isError, refetch } = useRepetitionIntervals();
  const { data: allSubjects } = useGetSubjects();

  const setDefault = useSetDefaultIntervals();
  const clearDefault = useClearDefaultIntervals();
  const setSubject = useSetSubjectIntervals();
  const clearSubject = useClearSubjectIntervals();

  // Only what the student has changed, keyed by list; everything else shows
  // the server's copy. Subjects picked from "إضافة مادة" but not saved yet
  // live in `added`.
  const [edits, setEdits] = useState<Record<string, number[]>>({});
  const [added, setAdded] = useState<{ subjectId: number; subjectName: string }[]>([]);
  const [pickedSubject, setPickedSubject] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [pendingReset, setPendingReset] = useState<PendingReset | null>(null);

  // The default every subject without its own list follows.
  const effectiveDefault = data ? data.defaultIntervals ?? data.systemIntervals : [];
  const savedSubjects = data?.subjects ?? [];

  const serverValue = (key: string): number[] | undefined => {
    if (key === DEFAULT_KEY) return effectiveDefault;
    return savedSubjects.find((s) => subjectKey(s.subjectId) === key)?.intervals;
  };
  const valueOf = (key: string) => edits[key] ?? serverValue(key) ?? effectiveDefault;
  const isDirty = (key: string) => {
    const server = serverValue(key);
    return !server || (key in edits && !sameIntervals(edits[key], server));
  };
  const edit = (key: string, next: number[]) => setEdits((prev) => ({ ...prev, [key]: next }));
  const dropEdit = (key: string) =>
    setEdits((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const subjectCards = [
    ...savedSubjects.map((s) => ({ ...s, isNew: false })),
    ...added
      .filter((a) => !savedSubjects.some((s) => s.subjectId === a.subjectId))
      .map((a) => ({ ...a, intervals: valueOf(subjectKey(a.subjectId)), isNew: true })),
  ];
  const customizable = (allSubjects ?? []).filter(
    (subject) => !subjectCards.some((card) => card.subjectId === subject.subjectID),
  );

  const dirtyKeys = [DEFAULT_KEY, ...subjectCards.map((s) => subjectKey(s.subjectId))].filter(isDirty);
  const { pendingHref, confirmLeave, cancelLeave } = useUnsavedChangesGuard(dirtyKeys.length > 0);

  const maxRepetitions = data?.maxRepetitions ?? 4;

  const saveDefault = async () => {
    const intervals = valueOf(DEFAULT_KEY);
    if (intervalsError(intervals, maxRepetitions)) return false;
    setBusyKey(DEFAULT_KEY);
    try {
      await setDefault.mutateAsync(intervals);
      dropEdit(DEFAULT_KEY);
      toastSuccess("تم حفظ الفترات الافتراضية", "Default intervals saved");
      return true;
    } catch (error) {
      toastApiError(t("تعذر حفظ الفترات الافتراضية", "Couldn't save the default intervals"), error);
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const saveSubject = async (subjectId: number, subjectName: string) => {
    const key = subjectKey(subjectId);
    const intervals = valueOf(key);
    if (intervalsError(intervals, maxRepetitions)) return false;
    setBusyKey(key);
    try {
      await setSubject.mutateAsync({ subjectId, subjectName, intervals });
      dropEdit(key);
      setAdded((prev) => prev.filter((a) => a.subjectId !== subjectId));
      toastSuccess(`تم حفظ فترات ${subjectName}`, `Saved ${subjectName}'s intervals`);
      return true;
    } catch (error) {
      toastApiError(t(`تعذر حفظ فترات ${subjectName}`, `Couldn't save ${subjectName}'s intervals`), error);
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const saveAll = async () => {
    let ok = true;
    for (const key of dirtyKeys) {
      if (key === DEFAULT_KEY) ok = (await saveDefault()) && ok;
      else {
        const card = subjectCards.find((s) => subjectKey(s.subjectId) === key);
        if (card) ok = (await saveSubject(card.subjectId, card.subjectName)) && ok;
      }
    }
    return ok;
  };

  const confirmReset = async () => {
    const reset = pendingReset;
    setPendingReset(null);
    if (!reset) return;

    if (reset.kind === "default") {
      setBusyKey(DEFAULT_KEY);
      try {
        await clearDefault.mutateAsync();
        dropEdit(DEFAULT_KEY);
        toastSuccess("عادت الفترات الافتراضية إلى إعداد النظام", "Default intervals are back to the system setting");
      } catch (error) {
        toastApiError(t("تعذر استعادة إعداد النظام", "Couldn't restore the system setting"), error);
      } finally {
        setBusyKey(null);
      }
      return;
    }

    const key = subjectKey(reset.subjectId);
    setBusyKey(key);
    try {
      await clearSubject.mutateAsync(reset.subjectId);
      dropEdit(key);
      toastSuccess(`أصبحت ${reset.subjectName} تتبع الفترات الافتراضية`, `${reset.subjectName} now follows the default intervals`);
    } catch (error) {
      toastApiError(t("تعذر إزالة التخصيص", "Couldn't remove the custom intervals"), error);
    } finally {
      setBusyKey(null);
    }
  };

  const addSubject = () => {
    const subject = allSubjects?.find((s) => String(s.subjectID) === pickedSubject);
    if (!subject) return;
    setAdded((prev) => [...prev, { subjectId: subject.subjectID, subjectName: subject.name }]);
    // Starts from the default, so the student only changes what differs.
    edit(subjectKey(subject.subjectID), effectiveDefault);
    setPickedSubject("");
  };

  const discardNew = (subjectId: number) => {
    setAdded((prev) => prev.filter((a) => a.subjectId !== subjectId));
    dropEdit(subjectKey(subjectId));
  };

  if (isLoading) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("جاري التحميل...", "Loading...")}</p>;
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-red-600 dark:text-red-400">{t("تعذر تحميل تفضيلات متقن", "Couldn't load Motqin preferences")}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="flex items-center gap-1.5 rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-800"
        >
          <RotateCcw size={14} />
          {t("إعادة المحاولة", "Try again")}
        </button>
      </div>
    );
  }

  const hasOwnDefault = data.defaultIntervals !== null;
  // The plan doesn't include the student's own intervals: the system's
  // apply everywhere, saving is refused, and what's saved waits for an
  // upgrade (removing it is still free).
  const locked = !data.customIntervalsAllowed;
  const defaultValue = valueOf(DEFAULT_KEY);

  return (
    <div className="flex flex-col gap-6">
      {pendingHref && (
        <UnsavedChangesDialog
          isSaving={busyKey !== null}
          onStay={cancelLeave}
          onDiscard={confirmLeave}
          onSaveAndLeave={async () => {
            if (await saveAll()) confirmLeave();
          }}
        />
      )}

      {pendingReset && (
        <ConfirmDialog
          title={
            pendingReset.kind === "default"
              ? t("استعادة إعداد النظام؟", "Restore the system setting?")
              : t(`إزالة الفترات الخاصة بـ ${pendingReset.subjectName}؟`, `Remove ${pendingReset.subjectName}'s own intervals?`)
          }
          description={
            pendingReset.kind === "default"
              ? t(`ستُحذف فتراتك الافتراضية، وتتبع موادك إعداد النظام (${listLabel(data.systemIntervals)} يوم).`, `Your default intervals will be deleted, and your subjects will follow the system setting (${listLabel(data.systemIntervals)} days).`)
              : t(`ستعود ${pendingReset.subjectName} إلى الفترات الافتراضية (${listLabel(effectiveDefault)} يوم).`, `${pendingReset.subjectName} will go back to the default intervals (${listLabel(effectiveDefault)} days).`)
          }
          confirmLabel={pendingReset.kind === "default" ? t("استعادة", "Restore") : t("إزالة", "Remove")}
          onConfirm={() => void confirmReset()}
          onClose={() => setPendingReset(null)}
        />
      )}

      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{t("تفضيلات متقن", "Motqin preferences")}</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {t("تحكّم في مواعيد مراجعة دروسك بالتكرار المتباعد.", "Control when your lessons come up for spaced-repetition review.")}
        </p>
      </div>

      {/* How the lists relate */}
      <div className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <Info size={18} className="mt-0.5 shrink-0" />
        <div className="flex flex-col gap-1 leading-relaxed">
          <p>
            {t(
              `بعد أن تذاكر درسًا، يجدول متقن له مراجعات على فترات تتباعد تدريجيًا. كل فترة هي عدد الأيام قبل المراجعة التالية، وعدد الفترات هو عدد المراجعات (حتى ${maxRepetitions}).`,
              `After you study a lesson, Motqin schedules reviews for it at gradually growing intervals. Each interval is the number of days before the next review, and the number of intervals is the number of reviews (up to ${maxRepetitions}).`,
            )}
          </p>
          <p className="text-xs text-blue-800/80 dark:text-blue-300/80">
            {t(
              `لكل مادة: فتراتها الخاصة إن وُجدت، وإلا فترات الإعداد الافتراضي، وإلا إعداد النظام (${listLabel(data.systemIntervals)} يوم).`,
              `For each subject: its own intervals if it has them, otherwise the default intervals, otherwise the system setting (${listLabel(data.systemIntervals)} days).`,
            )}
          </p>
        </div>
      </div>

      {locked && (
        <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Lock size={18} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1 leading-relaxed">
            <p className="font-semibold">{t("باقتك الحالية لا تشمل الفترات المخصصة", "Your current plan doesn't include custom intervals")}</p>
            <p className="mt-0.5">
              {t(
                `لذلك تُطبَّق فترات النظام (${listLabel(data.systemIntervals)} يوم) على كل موادك. فتراتك المحفوظة تبقى كما هي، وتعود للعمل عند الترقية.`,
                `So the system intervals (${listLabel(data.systemIntervals)} days) apply to all your subjects. Your saved intervals stay as they are and work again when you upgrade.`,
              )}
            </p>
          </div>
          <Link
            href="/subscription"
            className="shrink-0 rounded-full bg-amber-600 dark:bg-amber-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700 dark:hover:bg-amber-800"
          >
            {t("عرض الباقات", "See plans")}
          </Link>
        </div>
      )}

      {/* Default for every subject */}
      <section className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300">
            <BrainCircuit size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("الفترات الافتراضية", "Default intervals")}</h2>
              {hasOwnDefault ? <Badge tone="custom">{t("مخصصة", "Custom")}</Badge> : <Badge tone="system">{t("إعداد النظام", "System setting")}</Badge>}
              {locked && hasOwnDefault && <Badge tone="inactive">{t("غير مطبّقة", "Not applied")}</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {hasOwnDefault
                ? t("تنطبق على كل المواد التي ليس لها فترات خاصة.", "Applies to every subject without its own intervals.")
                : t("لم تحدد فترات بعد، فتتبع موادك إعداد النظام. عدّلها واحفظ لتصبح إعدادك الافتراضي.", "You haven't set intervals yet, so your subjects follow the system setting. Edit and save them to make them your default.")}
            </p>
          </div>
        </div>

        <IntervalsEditor
          value={defaultValue}
          onChange={(next) => edit(DEFAULT_KEY, next)}
          maxRepetitions={maxRepetitions}
          disabled={locked || busyKey === DEFAULT_KEY}
        />

        <CardActions
          dirty={isDirty(DEFAULT_KEY)}
          error={intervalsError(defaultValue, maxRepetitions)}
          saving={busyKey === DEFAULT_KEY}
          locked={locked}
          onSave={() => void saveDefault()}
          onUndo={() => dropEdit(DEFAULT_KEY)}
        >
          {hasOwnDefault && (
            <button
              type="button"
              onClick={() => setPendingReset({ kind: "default" })}
              disabled={busyKey !== null}
              className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <RotateCcw size={14} />
              {t("استعادة إعداد النظام", "Restore the system setting")}
            </button>
          )}
        </CardActions>
      </section>

      {/* Per-subject overrides */}
      <section className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300">
            <Layers size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("فترات خاصة بمادة", "Intervals for one subject")}</h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {t("لمادة تحتاج مراجعة أكثر أو أقل من غيرها — تحل محل الفترات الافتراضية لهذه المادة فقط.", "For a subject that needs more or less review than others — replaces the default intervals for that subject only.")}
            </p>
          </div>

          {/* Pick a subject to give its own list */}
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <select
              value={pickedSubject}
              onChange={(event) => setPickedSubject(event.target.value)}
              disabled={locked || customizable.length === 0}
              aria-label={t("اختر مادة", "Choose a subject")}
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-blue-400 disabled:opacity-60 sm:w-48 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">
                {customizable.length === 0 ? t("كل موادك مخصصة", "All your subjects are custom") : t("اختر مادة...", "Choose a subject...")}
              </option>
              {customizable.map((subject) => (
                <option key={subject.subjectID} value={subject.subjectID}>
                  {subject.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSubject}
              disabled={locked || !pickedSubject}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              <Plus size={15} />
              {t("إضافة", "Add")}
            </button>
          </div>
        </div>

        {subjectCards.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            {t("كل موادك تتبع الفترات الافتراضية. اختر مادة لتحدد لها فترات خاصة.", "All your subjects follow the default intervals. Choose a subject to give it its own intervals.")}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {subjectCards.map((card) => {
              const key = subjectKey(card.subjectId);
              const value = valueOf(key);
              return (
                <div
                  key={card.subjectId}
                  className={cn(
                    "flex flex-col gap-4 rounded-2xl border p-4",
                    card.isNew
                      ? "border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/10"
                      : "border-zinc-200 dark:border-zinc-800",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-zinc-900 dark:text-zinc-100">{card.subjectName}</h3>
                    {locked && !card.isNew && <Badge tone="inactive">{t("غير مطبّقة", "Not applied")}</Badge>}
                    {card.isNew ? (
                      <Badge tone="new">{t("جديدة — لم تُحفظ بعد", "New — not saved yet")}</Badge>
                    ) : (
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {formatReviewCount(value.length)} · {t(`آخرها بعد ${formatDayCount(value.reduce((sum, gap) => sum + gap, 0))} من المذاكرة`, `the last one ${formatDayCount(value.reduce((sum, gap) => sum + gap, 0))} after studying`)}
                      </span>
                    )}
                  </div>

                  <IntervalsEditor
                    value={value}
                    onChange={(next) => edit(key, next)}
                    maxRepetitions={maxRepetitions}
                    disabled={locked || busyKey === key}
                  />

                  <CardActions
                    dirty={isDirty(key)}
                    error={intervalsError(value, maxRepetitions)}
                    saving={busyKey === key}
                    locked={locked}
                    onSave={() => void saveSubject(card.subjectId, card.subjectName)}
                    onUndo={() => (card.isNew ? discardNew(card.subjectId) : dropEdit(key))}
                  >
                    {!card.isNew && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingReset({
                            kind: "subject",
                            subjectId: card.subjectId,
                            subjectName: card.subjectName,
                          })
                        }
                        disabled={busyKey !== null}
                        className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 size={14} />
                        {t("إزالة التخصيص", "Remove custom intervals")}
                      </button>
                    )}
                  </CardActions>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default MotqinSettingsPage;
