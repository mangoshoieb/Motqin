"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, CheckSquare, GripVertical, ChevronDown, ChevronUp, Square, Play, Pause, X, SkipForward, MoreVertical, Star, Pencil, Trash2, Save, TimerReset, Coffee, StickyNote, AlertTriangle } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { formatMinutes } from "@/app/lib/duration";
import { parseServerDate } from "@/app/lib/session-clock";
import { RichTextContent, RichTextEditor } from "@/components/ui/RichTextEditor";
import { NoteEditorPopup } from "@/components/ExecutionBoard/NoteEditorPopup";
import { TaskNotesFooter } from "./TaskNotesFooter";
import { BreakTimer, ExecutionSession, ExecutionTask } from "@/app/types/execution-board.types";
import { localeFor } from "@/app/lib/i18n";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

interface ExecutionTaskRowProps {
  task: ExecutionTask;
  sessions: ExecutionSession[]; // daily tasks only — every session logged for this task
  breakMinutes?: number; // break shown between sessions, from user preferences
  onToggleComplete: (id: string) => void;
  onAddSession?: (task: ExecutionTask) => void; // starts a new session for this task
  // Logs study done outside the app (status ManuallyCompleted).
  onAddCompletedSession?: (task: ExecutionTask) => void;
  onToggleSession?: (sessionId: string) => void; // play/pause an existing session
  // Keeps a session the backend marked Missed (app closed while it ran).
  onConfirmMissedSession?: (sessionId: string) => void;
  // overtime counter shown after the clock ran out — credit it or drop it
  onSaveOvertime?: (sessionId: string) => void;
  onDismissOvertime?: (sessionId: string) => void;
  onSpendOvertimeAsBreak?: (sessionId: string) => void; // bonus → rest instead of saving it
  // The board-wide break clock and its controls.
  breakTimer?: BreakTimer | null;
  // The day's most recently finished session (across every task) — the only
  // one a break may follow.
  breakSessionId?: string;
  onStartBreak?: (sessionId: string) => void;
  onStopBreak?: () => void;
  // title / duration edits from the expanded card, saved per field on blur
  onUpdateSession?: (sessionId: string, changes: { title?: string; durationMinutes?: number; notes?: string }) => boolean | void;
  onDeleteSession?: (sessionId: string) => void;
  onStartRevision?: (task: ExecutionTask) => void; // navigates into the real quiz flow
  onPostpone?: (task: ExecutionTask) => void; // sends an unfinished task to tomorrow
  onNotesChange: (id: string, noteList: string[]) => void;
  onEdit?: (task: ExecutionTask) => void;
  onDelete?: (task: ExecutionTask) => void;
  // Pointer handlers the list puts on the grip to run its own drag (no
  // native HTML5 drag — see ExecutionTaskList), and whether this row is
  // the one being dragged right now.
  dragHandleProps?: React.HTMLAttributes<HTMLSpanElement>;
  isDragging?: boolean;
}

// mm:ss, or h:mm:ss from an hour up (2:00:00, not 120:00) — the session
// clock runs in real time, so seconds are what move. `withHours` forces the
// hours part, so "elapsed / total" read alike when the total is an hour+.
const formatClock = (totalSeconds: number, withHours = totalSeconds >= 3600) => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const pad = (value: number) => value.toString().padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return withHours || hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
};

// A finished session's length: "1 س 3 د", "45 د", "2 س" — no seconds.
const formatDoneDuration = (minutes: number) => {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const h = tx("س", "h"), m = tx("د", "m");
  if (hours === 0) return `${rest} ${m}`;
  return rest === 0 ? `${hours} ${h}` : `${hours} ${h} ${rest} ${m}`;
};

// "2:40 م" — the time a session was finished, in local time (the server
// sends UTC without a zone). Undefined when there's no usable endTime.
const completedAtLabel = (endTime?: string) => {
  const ms = parseServerDate(endTime);
  return ms === null
    ? undefined
    : new Date(ms).toLocaleTimeString(localeFor("ar-EG-u-nu-latn"), { hour: "numeric", minute: "2-digit" });
};

// Break clock: counts toward the preference's break length. Once that's
// up (the page rings a chime then) a red counter shows how far past it the
// break has run (-01:05), next to the button that confirms the break is over.
function BreakBar({
  elapsedSeconds,
  breakMinutes,
  onStop,
}: {
  elapsedSeconds: number;
  breakMinutes: number;
  onStop?: () => void;
}) {
  const { t } = useI18n();
  const total = breakMinutes * 60;
  const done = elapsedSeconds >= total;

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "flex items-center gap-2 rounded-xl border px-3 py-1.5",
        done
          ? "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30"
          : "border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/30",
      )}
    >
      <Coffee
        size={14}
        className={cn("shrink-0", done ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")}
      />
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-xs",
          done ? "font-semibold text-amber-800 dark:text-amber-200" : "text-emerald-800 dark:text-emerald-200",
        )}
      >
        {done ? t("انتهت الاستراحة — حان وقت العودة", "Break's over — time to get back") : t("استراحة", "Break")}
      </span>
      {done && (
        <span
          dir="ltr"
          aria-label={t("الوقت الزائد على الاستراحة", "Time over the break")}
          className="shrink-0 rounded-lg bg-red-100 px-2 py-0.5 text-xs font-bold tabular-nums text-red-600 dark:bg-red-950/50 dark:text-red-400"
        >
          -{formatClock(elapsedSeconds - total)}
        </span>
      )}
      {!done && (
        <span className="shrink-0 rounded-lg bg-emerald-100 px-2 py-0.5 text-xs font-bold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          {formatClock(elapsedSeconds, total >= 3600)} / {formatClock(total)}
        </span>
      )}
      <button
        type="button"
        onClick={onStop}
        className={cn(
          "flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-white",
          done
            ? "animate-pulse bg-amber-600 hover:bg-amber-700 dark:bg-amber-700 dark:hover:bg-amber-800"
            : "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-800",
        )}
      >
        <Check size={12} />
        {done ? t("تأكيد انتهاء الاستراحة", "Confirm the break ended") : t("إنهاء الاستراحة", "End break")}
      </button>
    </div>
  );
}

const sessionInputClass =
  "mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-900 outline-none focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100";

export const ExecutionTaskRow = ({
  task,
  sessions,
  breakMinutes,
  onToggleComplete,
  onAddSession,
  onAddCompletedSession,
  onToggleSession,
  onConfirmMissedSession,
  onSaveOvertime,
  onDismissOvertime,
  onSpendOvertimeAsBreak,
  breakTimer,
  breakSessionId,
  onStartBreak,
  onStopBreak,
  onUpdateSession,
  onDeleteSession,
  onStartRevision,
  onPostpone,
  onNotesChange,
  onEdit,
  onDelete,
  dragHandleProps,
  isDragging = false,
}: ExecutionTaskRowProps) => {
  const { t, dir } = useI18n();
  // Background positions are physical: the notes tab hangs under the start
  // side (right in Arabic, left in English), and the strips follow it.
  const startSide = dir === "rtl" ? "right" : "left";
  const endSide = dir === "rtl" ? "left" : "right";
  // The notes footer: whether its list is showing, and a counter the
  // options menu bumps to open a new-note editor there.
  const [notesOpen, setNotesOpen] = useState(false);
  const [composeRequest, setComposeRequest] = useState(0);
  // Height of the task part of the card (the white panel, not the notes):
  // the side borders start at 65% of it, so a long notes list can't push
  // where they begin down into the footer.
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState<number | null>(null);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(([entry]) => setPanelHeight(entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height));
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  const borderStart = panelHeight === null ? "40%" : `${Math.round(panelHeight * 0.65)}px`;
  const [menuOpen, setMenuOpen] = useState(false);
  // The options menu folds away 1.5s after the cursor leaves it (coming
  // back in time cancels that), and right after any of its actions.
  const menuCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelMenuClose = () => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    menuCloseTimer.current = null;
  };
  const scheduleMenuClose = () => {
    cancelMenuClose();
    menuCloseTimer.current = setTimeout(() => setMenuOpen(false), 1500);
  };
  useEffect(() => cancelMenuClose, []);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [durationDraft, setDurationDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  // The session whose notes are open in the popup (the editor only).
  const [notesPopupFor, setNotesPopupFor] = useState<string | null>(null);
  // Backend priority 1/2/3 = focus slot; 1 is the most urgent and shows the
  // most stars. Anything else is an extra task with no stars.
  const stars = task.priority && task.priority >= 1 && task.priority <= 3 ? 4 - task.priority : 0;
  // What the task will take: the sum of its sessions once it has any (they
  // are what actually gets scheduled), otherwise the estimate it was
  // created with.
  const totalMinutes =
    sessions.length > 0
      ? sessions.reduce((sum, session) => sum + session.sessionDurationMinutes, 0)
      : task.estimatedMinutes;

  // Opening a card seeds the drafts from whatever the session currently holds.
  const openSession = (session: ExecutionSession) => {
    setExpandedSessionId(session.id);
    setTitleDraft(session.title);
    setDurationDraft(String(session.sessionDurationMinutes));
    setNotesDraft(session.notes ?? "");
  };

  const toggleExpanded = (session: ExecutionSession) => {
    if (expandedSessionId === session.id) setExpandedSessionId(null);
    else openSession(session);
  };

  // Title + duration are committed explicitly (the save button), unlike
  // the notes, which save themselves when the editor loses focus.
  const detailsChanged = (session: ExecutionSession) =>
    titleDraft.trim() !== session.title || Number(durationDraft) !== session.sessionDurationMinutes;

  const revertDetails = (session: ExecutionSession) => {
    setTitleDraft(session.title);
    setDurationDraft(String(session.sessionDurationMinutes));
  };

  const saveDetails = (session: ExecutionSession) => {
    if (!detailsChanged(session)) return;
    const title = titleDraft.trim();
    const durationMinutes = Number(durationDraft);
    if (!title || !Number.isFinite(durationMinutes) || durationMinutes < 1) {
      revertDetails(session);
      return;
    }
    const accepted = onUpdateSession?.(session.id, {
      ...(title !== session.title ? { title } : {}),
      ...(durationMinutes !== session.sessionDurationMinutes ? { durationMinutes } : {}),
    });
    // Refused (e.g. shorter than the time already spent) — show what's saved.
    if (accepted === false) revertDetails(session);
  };

  // The break is offered once, after the day's most recently completed
  // session (the one the student just finished) — not after every finished
  // one, and not again once its break is taken. While a break runs, only
  // that one shows.
  const offersBreak = (session: ExecutionSession) =>
    breakMinutes != null &&
    breakMinutes > 0 &&
    (breakTimer
      ? breakTimer.afterSessionId === session.id
      : session.id === breakSessionId && !session.breakCompleted);

  return (
    // Two layers so the notes colour can frame the card's lower part. The
    // outer one paints only an 8px strip down each side — white down to 65%
    // of the task part's height, then fading into the notes colour; the white panel inside sits
    // between them, so the strips read as borders, and its rounded bottom
    // corners curve smoothly into the notes box below.
    // Closed, the notes box is a half-width tab hanging under the card's
    // right side: the panel then reaches the left edge itself and ends with
    // a rounded corner there (the outer layer has no background of its own,
    // so the page shows beside the tab). Opening it brings the left strip
    // in as the box widens to the full width.
    <div
      className={cn(
        "relative flex min-w-0 flex-col rounded-lg px-2 transition-[background-size] duration-300",
        "[--card-bg:#ffffff] [--notes-bg:#dbeafe] dark:[--card-bg:#18181b] dark:[--notes-bg:#172554]",
        isDragging && "cursor-grabbing",
      )}
      style={{
        // Two side strips, plus a notes-coloured fill behind the panel's
        // rounded bottom corners — without it the page (black in dark mode)
        // showed through the pocket between the curve and the notes box.
        backgroundImage: [
          ...[0, 1].map(() => `linear-gradient(to bottom, var(--card-bg) ${borderStart}, var(--notes-bg) calc(${borderStart} + 32px))`),
          "linear-gradient(var(--notes-bg), var(--notes-bg))",
        ].join(", "),
        backgroundRepeat: "no-repeat",
        backgroundPosition: `${startSide} top, ${endSide} top, ${startSide} top ${Math.max(0, (panelHeight ?? 0) - 24)}px`,
        backgroundSize: `8px 100%, ${notesOpen ? "8px" : "0px"} 100%, ${panelHeight === null ? "0px" : notesOpen ? "100%" : "40px"} 32px`,
      }}
    >
      <div
        ref={panelRef}
        className={cn(
          "flex min-w-0 flex-col gap-3 bg-white py-5 ps-3 transition-[margin,padding,border-radius] duration-300 dark:bg-zinc-900",
          notesOpen ? "rounded-b-2xl pe-3" : "-me-2 rounded-se-lg rounded-ee-lg rounded-es-2xl pe-5",
        )}
      >
      <div className="flex items-center gap-3">
        {/* The only place a drag starts — a fixed-size grip at the card's
            edge, Jira-style — so text fields and buttons elsewhere on the
            card never fight the drag. */}
        {dragHandleProps && (
          <span
            {...dragHandleProps}
            title={t("اسحب لإعادة الترتيب", "Drag to reorder")}
            aria-label={t("اسحب لإعادة ترتيب المهمة", "Drag to reorder the task")}
            style={{ touchAction: "none" }}
            className={cn(
              "flex size-8 shrink-0 select-none items-center justify-center rounded-md text-zinc-300 transition hover:bg-zinc-100 hover:text-zinc-500 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300",
              isDragging ? "cursor-grabbing" : "cursor-grab",
            )}
          >
            <GripVertical size={18} className="pointer-events-none" />
          </span>
        )}
        <button type="button" onClick={() => onToggleComplete(task.id)} className="shrink-0">
          {task.completed ? (
            <CheckSquare size={22} className="text-emerald-500 dark:text-emerald-400" />
          ) : (
            <Square size={22} className="text-zinc-400" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p
              className={cn(
                "min-w-0 flex-1 text-sm font-medium truncate",
                task.completed && "line-through text-zinc-500 opacity-60"
              )}
            >
              {task.title}
            </p>
            {stars > 0 && (
              <div
                className="flex shrink-0 gap-0.5"
                title={t(`الأولوية ${task.priority}`, `Priority ${task.priority}`)}
                aria-label={t(`الأولوية ${stars} من 3`, `Priority ${stars} of 3`)}
              >
                {[1, 2, 3].map((star) => (
                  <Star
                    key={star}
                    size={18}
                    fill={star <= stars ? "currentColor" : "none"}
                    className={star <= stars ? "text-amber-400" : "text-zinc-300 dark:text-zinc-700"}
                  />
                ))}
              </div>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {task.subjectName ? `${task.subjectName} · ` : ""}
            {formatMinutes(totalMinutes)}
            {task.kind === "revision" && task.repetitionNumber != null
              ? t(` · التكرار #${task.repetitionNumber}`, ` · Repetition #${task.repetitionNumber}`)
              : ""}
            {task.countsInPerformance === false && (
              <span className="ms-2 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                {t("لا يُحسب في الأداء", "Doesn't count in performance")}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="relative" onMouseEnter={cancelMenuClose} onMouseLeave={() => menuOpen && scheduleMenuClose()}>
            <button type="button" title={t("خيارات المهمة", "Task options")} onClick={() => setMenuOpen((open) => !open)} className="flex size-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"><MoreVertical size={17} /></button>
            {menuOpen && (
              <div className="absolute end-0 top-9 z-20 min-w-36 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-800">
                <button type="button" onClick={() => { setMenuOpen(false); onEdit?.(task); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"><Pencil size={14} /> {t("تعديل المهمة", "Edit task")}</button>
                <button type="button" onClick={() => { setMenuOpen(false); setNotesOpen(true); setComposeRequest((n) => n + 1); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"><StickyNote size={14} /> {t("إضافة ملاحظة", "Add note")}</button>
                {!task.completed && onPostpone && <button type="button" onClick={() => { setMenuOpen(false); onPostpone(task); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"><SkipForward size={14} /> {t("إرسال إلى الغد", "Move to tomorrow")}</button>}
                <button type="button" onClick={() => { setMenuOpen(false); onDelete?.(task); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 size={14} /> {t("حذف المهمة", "Delete task")}</button>
              </div>
            )}
          </div>

          {task.kind === "revision" && (
            <button
              type="button"
              onClick={() => onStartRevision?.(task)}
              className="px-4 py-2 rounded-full bg-blue-600 dark:bg-blue-700 text-white text-sm font-semibold hover:bg-blue-700 dark:hover:bg-blue-800 transition"
            >
              {t("ابدأ المراجعة", "Start review")}
            </button>
          )}
        </div>
      </div>

      {task.kind === "daily" && (
        <div className="flex flex-col gap-2 ps-9">
          {/* {sessions.length > 0 && breakMinutes != null && breakMinutes > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <Coffee size={13} className="shrink-0 text-amber-500" />
              استراحة بين الجلسات: {breakMinutes} دقيقة
            </div>
          )} */}
          {sessions.map((session, index) => {
            const expanded = expandedSessionId === session.id;
            const elapsedSeconds = session.elapsedSeconds ?? session.actualMinutes * 60;

            return (
              <div key={session.id} className="flex flex-col gap-2">
              {/* Break marker between one session and the next, from
                  pomodoroBreakMinutes in the user's preferences. Only after
                  the last completed session (or one whose break is already
                  running) — there's nothing to rest from before that. */}
              {index > 0 && offersBreak(sessions[index - 1]) && (
                <div className="flex items-center gap-2 px-1 text-[11px] text-amber-700 dark:text-amber-300">
                  <span className="h-px flex-1 bg-amber-200 dark:bg-amber-900/60" />
                  <Coffee size={12} className="shrink-0" />
                  <span className="shrink-0">{t(`استراحة ${breakMinutes} دقيقة`, `${breakMinutes}-minute break`)}</span>
                  {breakTimer?.afterSessionId !== sessions[index - 1].id && (
                    <button
                      type="button"
                      onClick={() => onStartBreak?.(sessions[index - 1].id)}
                      className="shrink-0 rounded-md border border-amber-300 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-amber-100 dark:border-amber-800 dark:hover:bg-amber-950/40"
                    >
                      {t("ابدأ الاستراحة", "Start break")}
                    </button>
                  )}
                  <span className="h-px flex-1 bg-amber-200 dark:bg-amber-900/60" />
                </div>
              )}
              <div
                className="rounded-xl border border-zinc-200 dark:border-zinc-700"
              >
                {/* Collapsed header: clicking it (or the chevron) opens the
                    card for editing; play/pause acts right away. */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpanded(session)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleExpanded(session);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2 px-3 py-1.5"
                >
                  {session.status === "completed" ? (
                    <span className="flex shrink-0 items-center gap-1.5">
                      {/* Done — the "completed at" tag sits by the time. */}
                      <CheckCircle2 size={16} className="text-emerald-500 dark:text-emerald-400" aria-hidden />
                      {/* The break after this session is on the record. */}
                      {session.breakCompleted && (
                        <span
                          title={t("تم تسجيل الاستراحة بعد هذه الجلسة", "A break was logged after this session")}
                          className="flex size-5 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                        >
                          <Coffee size={11} />
                        </span>
                      )}
                      {/* Manual break after this session (covers the last one,
                          which has no divider below it). */}
                      {offersBreak(session) && !session.overtimeRunning &&
                        breakTimer?.afterSessionId !== session.id && (
                          <button
                            type="button"
                            title={t("بدء استراحة بعد هذه الجلسة", "Start a break after this session")}
                            onClick={(event) => {
                              event.stopPropagation();
                              onStartBreak?.(session.id);
                            }}
                            className="flex size-6 items-center justify-center rounded-full text-amber-500 dark:text-amber-400 transition hover:bg-amber-50 dark:hover:bg-amber-950/40"
                          >
                            <Coffee size={13} />
                          </button>
                        )}
                    </span>
                  ) : session.status === "missed" ? (
                    <span
                      title={t("انتهت هذه الجلسة أثناء إغلاق التطبيق", "This session ended while the app was closed")}
                      className="shrink-0 rounded-md bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300"
                    >
                      {t("فائتة", "Missed")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      title={session.status === "active" ? t("إيقاف مؤقت", "Pause") : t("بدء الجلسة", "Start session")}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleSession?.(session.id);
                      }}
                      className="flex size-7 shrink-0 items-center justify-center rounded-full text-blue-600 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                    >
                      {session.status === "active" ? (
                        <Pause size={16} />
                      ) : (
                        <Play size={16} />
                      )}
                    </button>
                  )}

                  {/* Which session of the task this is — they're listed in
                      orderInPlan order, so the position is the number. */}
                  <span
                    aria-hidden
                    className="flex size-5 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-[10px] font-bold tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                  >
                    {index + 1}
                  </span>

                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <span className="sr-only">{t(`الجلسة ${index + 1}: `, `Session ${index + 1}: `)}</span>
                    {session.title}
                  </span>

                  {/* The clock — or, once done, how long it took (fitted to its
                      text) followed by the "done" tag, which then takes the
                      clock's place and width so the column stays even. */}
                  <span
                    className={cn(
                      "shrink-0 rounded-lg px-2 py-0.5 text-center text-xs font-medium tabular-nums",
                      // One fixed width for the running/upcoming clocks, so
                      // they line up down the list; a done duration just fits.
                      session.status !== "completed" && "w-40",
                      session.status === "active"
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
                    )}
                  >
                    {session.status === "completed"
                      ? formatDoneDuration(session.sessionDurationMinutes)
                      : <>{formatClock(elapsedSeconds, session.sessionDurationMinutes >= 60)} / {formatClock(session.sessionDurationMinutes * 60)}</>}
                  </span>

                  {/* When it was finished (the server's endTime). */}
                  {session.status === "completed" && (
                    <span
                      title={session.manuallyCompleted ? t("جلسة سُجّلت يدويًا بعد إتمامها", "Session logged by hand after it was done") : undefined}
                      className="w-40 shrink-0 truncate rounded-lg bg-emerald-50 px-2 py-0.5 text-center text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      {session.manuallyCompleted ? t("مكتمل يدويًا", "Done by hand") : t("مكتمل", "Done")}
                      {completedAtLabel(session.endTime) && (
                        <span className="font-normal tabular-nums"> · {completedAtLabel(session.endTime)}</span>
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onDeleteSession?.(session.id);
                    }}
                    title={t("حذف الجلسة", "Delete session")}
                    className="shrink-0 text-zinc-400 transition hover:text-red-600 dark:hover:text-red-400"
                  >
                    <X size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleExpanded(session);
                    }}
                    title={expanded ? t("إغلاق", "Close") : t("تعديل الجلسة", "Edit session")}
                    className="shrink-0 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>

                {/* The backend ended this session as Missed — the app was
                    closed or crashed while it ran. The student decides
                    whether it counts. */}
                {session.status === "missed" && (
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="flex flex-wrap items-center gap-2 border-t border-red-200 bg-red-50 px-3 py-1.5 dark:border-red-900/50 dark:bg-red-950/30"
                  >
                    <AlertTriangle size={14} className="shrink-0 text-red-600 dark:text-red-400" />
                    <span className="min-w-0 flex-1 text-xs text-red-800 dark:text-red-200">
                      {t("أُغلق التطبيق أثناء هذه الجلسة — هل أتممتها؟", "The app was closed during this session — did you finish it?")}
                    </span>
                    <button
                      type="button"
                      onClick={() => onConfirmMissedSession?.(session.id)}
                      title={t("احتساب الجلسة كمكتملة", "Count the session as done")}
                      className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 dark:bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 dark:hover:bg-emerald-800"
                    >
                      <Check size={12} />
                      {t("تأكيد الإتمام", "Confirm done")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession?.(session.id)}
                      title={t("حذف الجلسة", "Delete session")}
                      className="flex shrink-0 items-center gap-1 rounded-md border border-red-300 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
                    >
                      <Trash2 size={12} />
                      {t("حذف", "Delete")}
                    </button>
                  </div>
                )}

                {session.overtimeRunning && (
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-3 py-1.5 dark:border-amber-900/50 dark:bg-amber-950/30"
                  >
                    <TimerReset size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="min-w-0 flex-1 truncate text-xs text-amber-800 dark:text-amber-200">
                      {t("انتهى وقت الجلسة — ما زلت تعمل؟ :", "Session time is up — still working? :")}
                    </span>
                    <span
                      title={t("يختفي هذا العداد بعد ساعتين من انتهاء الجلسة", "This counter disappears two hours after the session ends")}
                      className="shrink-0 text-xs font-bold tabular-nums text-amber-800 dark:text-amber-200"
                    >
                      +{formatClock(session.overtimeSeconds ?? 0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSaveOvertime?.(session.id)}
                      title={t("إضافة الوقت الإضافي إلى الجلسة", "Add the extra time to the session")}
                      className="flex shrink-0 items-center gap-1 rounded-md bg-amber-600 dark:bg-amber-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 dark:hover:bg-amber-800"
                    >
                      <Save size={12} />
                      {t("حفظ", "Save")}
                        {/* إضافةإلى وقت الجلسة */}
                    </button>
                    {!breakTimer && offersBreak(session) && (
                      <button
                        type="button"
                        onClick={() => onSpendOvertimeAsBreak?.(session.id)}
                        title={t("احتساب الوقت الإضافي كاستراحة", "Count the extra time as a break")}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-amber-400 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-950/40"
                      >
                        <Coffee size={12} />
                        {t("استراحة", "Break")}
                        {/* إضافةإلى وقت الاستراحة */}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissOvertime?.(session.id)}
                      title={t("تجاهل", "Dismiss")}
                      className="shrink-0 text-amber-500 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {expanded && (
                  <div className="flex flex-col gap-3 border-t border-zinc-200 px-3 py-3 dark:border-zinc-700">
                    {/* Title and duration are saved together with the
                        button that appears once either changed (Enter also
                        saves, Escape reverts). Notes save on their own. */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <label className="flex-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t("عنوان الجلسة", "Session title")}
                      <input
                        value={titleDraft}
                        onChange={(event) => setTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveDetails(session);
                          if (event.key === "Escape") revertDetails(session);
                        }}
                        placeholder={t("مثال: مراجعة الفصل الأول", "e.g. Review chapter one")}
                        className={sessionInputClass}
                      />
                    </label>

                    <label className="text-[11px] text-zinc-500 sm:w-32 dark:text-zinc-400">
                      {t("المدة بالدقائق", "Duration in minutes")}
                      <input
                        type="number"
                        min={1}
                        value={durationDraft}
                        onChange={(event) => setDurationDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveDetails(session);
                          if (event.key === "Escape") revertDetails(session);
                        }}
                        className={sessionInputClass}
                      />
                    </label>

                    {detailsChanged(session) && (
                      <div className="flex gap-1.5 sm:pb-0.5">
                        <button
                          type="button"
                          onClick={() => revertDetails(session)}
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          {t("إلغاء", "Cancel")}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveDetails(session)}
                          className="flex items-center gap-1 rounded-lg bg-blue-600 dark:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800"
                        >
                          <Save size={13} />
                          {t("حفظ", "Save")}
                        </button>
                      </div>
                    )}
                    </div>

                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t("ملاحظات الجلسة", "Session notes")}
                      {notesPopupFor === session.id ? (
                        // Being edited in the popup — shown here as it reads.
                        <div className="mt-1 rounded-lg border border-dashed border-zinc-200 px-3 py-2 dark:border-zinc-700">
                          <RichTextContent value={notesDraft} className="text-sm text-zinc-600 dark:text-zinc-300" />
                        </div>
                      ) : (
                        <RichTextEditor
                          value={notesDraft}
                          onChange={setNotesDraft}
                          onBlur={() => onUpdateSession?.(session.id, { notes: notesDraft })}
                          onEscape={() => setNotesDraft(session.notes ?? "")}
                          placeholder={t("أضف ملاحظة عن هذه الجلسة...", "Add a note about this session...")}
                          className="mt-1"
                          minHeightClass="min-h-14"
                          onExpand={() => setNotesPopupFor(session.id)}
                        />
                      )}
                      {notesPopupFor === session.id && (
                        // The same notes box, bigger — no "add note": a session has one.
                        <NoteEditorPopup
                          heading={t("ملاحظات الجلسة", "Session notes")}
                          subtitle={session.title}
                          onClose={() => setNotesPopupFor(null)}
                        >
                          <RichTextEditor
                            value={notesDraft}
                            onChange={setNotesDraft}
                            onBlur={() => onUpdateSession?.(session.id, { notes: notesDraft })}
                            onEscape={() => setNotesDraft(session.notes ?? "")}
                            placeholder={t("أضف ملاحظة عن هذه الجلسة...", "Add a note about this session...")}
                            autoFocus
                            minHeightClass="min-h-64"
                          />
                        </NoteEditorPopup>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* The break that follows this session, once started. */}
              {breakTimer?.afterSessionId === session.id && breakMinutes != null && breakMinutes > 0 && (
                <BreakBar
                  elapsedSeconds={breakTimer.elapsedSeconds}
                  breakMinutes={breakMinutes}
                  onStop={onStopBreak}
                />
              )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onAddSession?.(task)}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              {t("+ إضافة جلسة", "+ Add session")}
            </button>
            {/* For work already done — no timer to sit through. */}
            <button
              type="button"
              title={t("سجّل وقتًا ذاكرته خارج التطبيق", "Log time you studied outside the app")}
              onClick={() => onAddCompletedSession?.(task)}
              className="flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <CheckCircle2 size={13} />
              {t("إضافة جلسة منتهية", "Add a finished session")}
            </button>
          </div>
        </div>
      )}

      </div>

      {/* Notes footer — a short bar closing the card: the notes icon, how
          many there are, and "add"; it opens into the full list. */}
      <TaskNotesFooter
        notes={task.noteList ?? []}
        systemNotes={task.systemNotes}
        open={notesOpen}
        onOpenChange={setNotesOpen}
        composeRequest={composeRequest}
        onChange={(noteList) => onNotesChange(task.id, noteList)}
        title={task.title}
      />
    </div>
  );
};
