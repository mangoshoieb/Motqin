"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { usePlannerPerformance } from "@/app/hooks/usePlannerPerformance";
import { useExecutionBoard, ExecutionBoardData } from "@/app/hooks/useExecutionBoard";
import { useBreakMinutes } from "@/app/hooks/useBreakMinutes";
import { useWeekStart } from "@/app/hooks/useUserPreferences";
import { weekData } from "@/app/data/days";
import { addPostponedTask } from "@/app/data/postponedTasksStore";
import { studyPlanErrorMessage } from "@/app/lib/study-plan-errors";
import { BreakTimer, ExecutionSession, ExecutionTask } from "@/app/types/execution-board.types";
import { ExecutionBoardHeader } from "@/components/ExecutionBoard/ExecutionBoardHeader";
import { ExecutionTaskList } from "@/components/ExecutionBoard/ExecutionTaskList";
import { AddTaskDialog } from "@/components/ExecutionBoard/AddTaskDialog";
import { ConfirmDialog } from "@/components/ExecutionBoard/ConfirmDialog";
import { AddCompletedSessionDialog } from "@/components/ExecutionBoard/AddCompletedSessionDialog";
import { SpacedRepetitionColumn } from "@/components/ExecutionBoard/SpacedRepetitionColumn";
import { StudyPlanDuration, studyPlansService, studySessionsService } from "@/app/services/motqin";
import {
  dateForDay,
  dateOnly,
  weekPositionOf,
  lastCompletedSessionId,
  nextFreePriority as nextFreePrioritySlot,
  priorityForPosition,
  sortByPriority as sortTasksByPriority,
  sortSessionsByOrder,
  studySessionToExecutionSession,
} from "@/app/lib/study-plan";
import { clearSessionClock, elapsedSinceStart, extraMinutesFor, saveSessionClock } from "@/app/lib/session-clock";
import { notifyBreakFinished, primeSessionAlerts, startBreakRing } from "@/app/lib/session-alerts";
import {
  onSessionStoppedOnServer,
  trackSessionStart,
  waitForSessionStart,
} from "@/app/lib/session-requests";
import { getApiErrorStatus, isAuthGateError, toastApiError } from "@/app/lib/api-error";
import { elapsedSecondsOf, useSessionTimerStore } from "@/app/lib/session-timer.store";
import { formatMinutes } from "@/app/lib/duration";
import {
  ACTIVE_STUDY_SESSION_KEY,
  ADDITIONAL_TIME_KEY,
  secondsNow,
  useActiveStudySession,
  useAdditionalTime,
} from "@/app/hooks/useActiveStudySession";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

// A break taken from the extra-minutes timer starts where that timer was
// (1:00 of extra time → the break at 1:00). The server counts the break from
// its own break-start, i.e. from zero, so that head start is remembered per
// session and added to every figure the server gives — otherwise the first
// sync would send the break clock back to 0:00.
const BREAK_HEAD_START_KEY = (sessionId: string) => `motqin:break-head-start:${sessionId}`;
const breakHeadStart = (sessionId: string) => {
  try {
    return Number(window.localStorage.getItem(BREAK_HEAD_START_KEY(sessionId))) || 0;
  } catch {
    return 0;
  }
};
const setBreakHeadStart = (sessionId: string, seconds: number) => {
  try {
    if (seconds > 0) window.localStorage.setItem(BREAK_HEAD_START_KEY(sessionId), String(Math.floor(seconds)));
    else window.localStorage.removeItem(BREAK_HEAD_START_KEY(sessionId));
  } catch {
    // Storage off — the break just counts from the server's start.
  }
};

const ExecutionBoardPage = () => {
  const { t } = useI18n();
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const dayIndex = Number(params.dayIndex);
  const parsedWeek = Number(searchParams.get("week") ?? "0");
  // Any week, earlier or later — the arrows page day by day through them.
  const weekOffset = Number.isFinite(parsedWeek) ? Math.trunc(parsedWeek) : 0;

  // Weeks start on the student's chosen day; dayIndex is the weekday
  // (1 = Sunday … 7 = Saturday) and weekOffset counts weeks from this one.
  const weekStart = useWeekStart();
  const boardDate = dateForDay(dayIndex, weekOffset, weekStart);
  const { data, isLoading } = useExecutionBoard(dayIndex, weekOffset, weekStart);
  // The server's completed sessions and studied minutes for this day (today
  // on every plan; other days when the plan has performance tracking).
  const dayPerformance = usePlannerPerformance(data?.day.date, data?.day.date).get(data?.day.date ?? "");

  // The arrows beside the title: the day before / after, crossing into the
  // previous or next week at the ends (days run 1 = Sunday … 7 = Saturday).
  // The arrows beside the title: the day before / after, crossing into the
  // previous or next week at its first / last day (whichever weekdays those
  // are for this student).
  const goToDay = (offset: -1 | 1) => {
    if (!boardDate) return;
    const target = new Date(`${boardDate}T00:00:00`);
    target.setDate(target.getDate() + offset);
    const position = weekPositionOf(target, weekStart);
    router.push(`/planner/execution/${position.dayIndex}?week=${position.weekOffset}`);
  };
  // Session and break lengths, from the user's saved planner preferences.
  const { sessionMinutes, breakMinutes } = useBreakMinutes();

  const [tasks, setTasks] = useState<ExecutionTask[]>([]);
  const [sessions, setSessions] = useState<ExecutionSession[]>([]);
  // `?addTask=1` (from the week board's "إضافة مهمة") opens the dialog on
  // arrival; the param is dropped from the URL so a refresh doesn't reopen it.
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(searchParams.get("addTask") === "1");
  useEffect(() => {
    if (searchParams.get("addTask") === "1") {
      router.replace(`/planner/execution/${dayIndex}?week=${weekOffset}`);
    }
    // Only on mount — the param is consumed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [editingTask, setEditingTask] = useState<ExecutionTask | null>(null);
  const [sessionPendingDelete, setSessionPendingDelete] = useState<ExecutionSession | null>(null);
  // The task whose "add a finished session" dialog is open (null = closed).
  const [completedSessionTask, setCompletedSessionTask] = useState<ExecutionTask | null>(null);
  // Only one break runs at a time; it counts up and turns into "overrun"
  // once it passes the preference's break length.
  const [breakTimer, setBreakTimer] = useState<BreakTimer | null>(null);
  // Non-zero while a break-start/break-end round-trip is in flight, so a
  // refetch landing meanwhile doesn't restore (or drop) the break clock
  // from data that predates it.
  const [breakRequests, setBreakRequests] = useState(0);

  // Priority slots (1 = ★★★, 2 = ★★, 3 = ★, else no stars) — the same
  // helpers drive the week board so both views order tasks identically.
  const sortByPriority = (items: ExecutionTask[]) =>
    sortTasksByPriority(items, (task) => task.priority);
  const nextFreePriority = (items: ExecutionTask[]) =>
    nextFreePrioritySlot(items.map((task) => task.priority));

  // Seed local state once the (mock, for now) data resolves. Adjusting
  // state during render instead of in an effect, per React's rules on
  // deriving state from props/query results.
  const [initializedFor, setInitializedFor] = useState<ExecutionBoardData | null | undefined>(undefined);
  if (data && data !== initializedFor) {
    setInitializedFor(data);
    setTasks(sortByPriority([...data.detail.dailyTasks, ...data.detail.revisionTasks]));
    // The extra-minutes timer isn't part of a session's own state any more —
    // it comes from GET /additional-time (see `extra` below).
    setSessions(data.detail.sessions);
    // The break clock follows the server: a break started (break-start) but
    // not ended (break-end) is still running — after a reload or on another
    // device — and one the server shows as taken is over.
    if (breakRequests === 0) {
      const runningBreak = data.detail.sessions.find((s) => s.breakStartTime && !s.breakCompleted);
      setBreakTimer((current) => {
        if (current && !data.detail.sessions.some((s) => s.id === current.afterSessionId && s.breakCompleted)) {
          return current;
        }
        return runningBreak
          ? { afterSessionId: runningBreak.id, elapsedSeconds: (elapsedSinceStart(runningBreak.breakStartTime) ?? 0) + breakHeadStart(runningBreak.id) }
          : null;
      });
    }
  }

  // GET /study-session/active knows about a running break too, with the
  // server's own count of its seconds — better than this device's clock
  // against breakStartTime. Applied whenever a new answer arrives, to a
  // break that follows a session on this board.
  const { data: active, dataUpdatedAt: activeFetchedAt } = useActiveStudySession();
  const [breakSyncedAt, setBreakSyncedAt] = useState(0);
  if (active !== undefined && activeFetchedAt !== breakSyncedAt && sessions.length > 0) {
    setBreakSyncedAt(activeFetchedAt);
    const onBreakHere =
      active?.isOnBreak && breakRequests === 0 && sessions.some((s) => s.id === String(active.session.id));
    if (onBreakHere) {
      const afterSessionId = String(active.session.id);
      const elapsedSeconds = secondsNow(active.breakElapsedSeconds, activeFetchedAt) + breakHeadStart(afterSessionId);
      setBreakTimer((current) =>
        current?.afterSessionId === afterSessionId && Math.abs(current.elapsedSeconds - elapsedSeconds) <= 3
          ? current
          : { afterSessionId, elapsedSeconds },
      );
    }
  }

  // Pulls the day's tasks and sessions back from the server (the pause
  // endpoint splits a session in two, so the list changes underneath us),
  // then marks the task complete once every one of its sessions is — unless
  // the server already did.
  const refetchBoard = async (taskId?: string) => {
    const boardKey = ["execution-board", dayIndex, weekOffset, weekStart];
    await queryClient.refetchQueries({ queryKey: boardKey });
    const fresh = queryClient.getQueryData<ExecutionBoardData | null>(boardKey);
    if (!fresh || !taskId) return;

    const task = fresh.detail.dailyTasks.find((t) => t.id === taskId);
    const taskSessions = fresh.detail.sessions.filter((s) => s.taskId === taskId);
    const allDone = taskSessions.length > 0 && taskSessions.every((s) => s.status === "completed");
    if (!task || task.completed || !allDone) return;

    try {
      await studyPlansService.toggleStatus(Number(taskId));
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, completed: true } : t)));
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      toastSuccess("اكتملت المهمة", "Task completed");
    } catch {
      toast.error(t("تعذر حفظ حالة المهمة", "Couldn't save the task status"));
    }
  };

  // The ticker below runs off an interval that is set up once, so it reads
  // the sessions through a ref instead of a stale closure.
  const sessionsRef = useRef<ExecutionSession[]>([]);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);
  const tasksRef = useRef<ExecutionTask[]>([]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const setSessionStatus = (sessionId: string, status: ExecutionSession["status"]) =>
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, status } : s)));

  // Non-zero while a start/pause round-trip is in flight. The rows and the
  // app-wide clock are allowed to disagree until it settles, so the
  // reconciliation below must keep its hands off.
  const sessionRequests = useRef(0);

  // What the app-wide clock needs to know about a session to run it. Reads
  // the tasks through their ref, so it stays stable for the ticker below.
  const runningSessionFor = useCallback(
    (session: ExecutionSession) => ({
      sessionId: session.id,
      taskId: session.taskId,
      title: session.title,
      taskTitle: tasksRef.current.find((t) => t.id === session.taskId)?.title,
      durationSeconds: session.sessionDurationMinutes * 60,
      dayIndex,
      weekOffset,
    }),
    [dayIndex, weekOffset],
  );

  // The clock ran out (GlobalSessionTimer noticed, rang, and sent /end):
  // show the session as completed here. Its extra-minutes timer appears once
  // GET /additional-time answers for it (GlobalSessionTimer asks after /end).
  const markSessionTimedOut = useCallback((sessionId: string) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              status: "completed",
              // Just finished — the session a break may now follow.
              endTime: new Date().toISOString(),
              elapsedSeconds: s.sessionDurationMinutes * 60,
              actualMinutes: s.sessionDurationMinutes,
            }
          : s,
      ),
    );
    clearSessionClock(sessionId);
  }, []);

  // The clock is persisted, so it outlives the page — and it can outlive the
  // session it was timing too: paused from another device, split in two by a
  // pause, or ended. Whenever the server's own view of this day says that
  // session isn't running, the clock goes; otherwise the floating box counts
  // down against rows that sit at 00:00 with a play button.
  useEffect(() => {
    // Nothing to compare against until the day's own data is in: on the
    // first render `sessions` is empty simply because it hasn't loaded.
    if (isLoading || !data || sessionRequests.current > 0) return;

    const clock = useSessionTimerStore.getState();
    const running = clock.session;
    if (!running || clock.status === "finished") return;
    // Only this board's own day — the clock may be timing another day.
    if (running.dayIndex !== dayIndex || running.weekOffset !== weekOffset) return;
    if (sessions.some((s) => s.id === running.sessionId && s.status === "active")) return;

    console.warn("[SESSION CLOCK] dropping a clock the server isn't running", running.sessionId);
    // The stored record stays: it holds the seconds this session actually
    // worked, and it is what a later restore reads instead of falling back
    // to guessing from the server's startTime.
    clock.clear();
  }, [sessions, data, isLoading, dayIndex, weekOffset]);

  // Wall clock, refreshed by the ticker below — what the extra-minutes timer
  // counts against.
  const [now, setNow] = useState(() => Date.now());

  // Once a second: the break clock, the extra-minutes timer, and the running
  // session's elapsed time — which is read from the app-wide timer store
  // (GlobalSessionTimer keeps it going on every page, so the row here just
  // mirrors it).
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
      // The break clock, if one is running.
      setBreakTimer((prev) => (prev ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 } : prev));

      const active = sessionsRef.current.find((s) => s.status === "active");
      if (!active) return;

      const clock = useSessionTimerStore.getState();
      if (clock.session?.sessionId !== active.id) {
        // The server says it's running but nothing here is timing it (a
        // reload on another device, a cleared store): adopt it, from
        // wherever its clock was, so it keeps going.
        // Not one the server was found to have stopped, though — that row
        // is being brought in line with the server instead.
        if (!clock.session && !stoppedOnServer.current.has(active.id)) {
          // Reads only refs and the route's day, so the interval's closure
          // holding an older copy of this helper is harmless.
          clock.start(runningSessionFor(active), active.elapsedSeconds ?? active.actualMinutes * 60);
        }
        return;
      }

      if (clock.status === "finished") {
        markSessionTimedOut(active.id);
        return;
      }

      const elapsed = elapsedSecondsOf(clock);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === active.id && s.elapsedSeconds !== elapsed
            ? { ...s, elapsedSeconds: elapsed, actualMinutes: Math.floor(elapsed / 60) }
            : s,
        ),
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [markSessionTimedOut, runningSessionFor, dayIndex, weekOffset]);

  // Whether a session is running — on this board, or per GET /active (the
  // app was reopened, or it runs on another day or device). A session the
  // board already shows as finished doesn't count, in case /active is a
  // moment behind.
  const sessionRunning =
    sessions.some((s) => s.status === "active") ||
    (!!active &&
      !active.isOnBreak &&
      !sessions.some(
        (s) => s.id === String(active.session.id) && (s.status === "completed" || s.status === "missed"),
      ));

  // The extra-minutes timer (GET /additional-time): which session it belongs
  // to and how far it has counted, from the server's figure plus the time
  // since it was fetched. It disappears once the server's limit (2 hours
  // after the session ended) is reached, and never while a session runs.
  const { data: extra, dataUpdatedAt: extraFetchedAt } = useAdditionalTime();
  const extraSeconds = extra ? secondsNow(extra.additionalSeconds, extraFetchedAt) : 0;
  // `now` is the ticker's clock, so this re-reads every second.
  const extraShowing =
    !!extra && !sessionRunning && now - extraFetchedAt < extra.secondsUntilIgnored * 1000;
  const extraSessionId = extraShowing ? String(extra.sessionId) : null;

  // Each task's sessions, in orderInPlan order (see sortSessionsByOrder),
  // with the extra-minutes timer put on the session it belongs to.
  const sessionsByTaskId = useMemo(() => {
    const map = new Map<string, ExecutionSession[]>();
    for (const session of sessions) {
      const s =
        session.id === extraSessionId
          ? { ...session, overtimeRunning: true, overtimeSeconds: extraSeconds }
          : session;
      const list = map.get(s.taskId) ?? [];
      list.push(s);
      map.set(s.taskId, list);
    }
    for (const [taskId, list] of map) map.set(taskId, sortSessionsByOrder(list));
    return map;
  }, [sessions, extraSessionId, extraSeconds]);

  // The one session on the whole board a break may follow — none while a
  // session is running (no break line or button then).
  const lastCompletedId = useMemo(() => lastCompletedSessionId(sessions), [sessions]);
  const breakSessionId = sessionRunning ? undefined : lastCompletedId;

  const toggleTaskComplete = (id: string) => {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;

    const completed = !task.completed;
    setTasks((prev) => prev.map((item) => (item.id === id ? { ...item, completed } : item)));

    void studyPlansService.toggleStatus(Number(id))
      .then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
      .catch(() => {
        setTasks((prev) => prev.map((item) => (item.id === id ? { ...item, completed: task.completed } : item)));
        toast.error(t("تعذر حفظ حالة المهمة", "Couldn't save the task status"));
      });
  };

  // A task holds any number of notes — userNotes is a list, one entry each,
  // and the whole list goes out on every change (add, edit, delete).
  const updateTaskNotes = (id: string, noteList: string[]) => {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;

    const joined = noteList.join("\n") || (task.systemNotes ?? []).join("\n");
    setTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, noteList, notes: joined } : item)),
    );

    void studyPlansService.update(Number(id), { userNotes: noteList })
      .then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
      .catch(() => {
        setTasks((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, noteList: task.noteList, notes: task.notes } : item,
          ),
        );
        toast.error(t("تعذر حفظ ملاحظات المهمة", "Couldn't save the task notes"));
      });
  };

  // Only one session runs app-wide, so starting one pauses whatever else was
  // running — on the server too, not just in local state. This is what makes
  // resuming a session match how a person actually studies.
  // The server's own record of one session, put on its row — used whenever a
  // start or pause is refused, since the board's cached day can be stale
  // (and identical to what's cached, so a refetch alone wouldn't re-seed
  // it). Returns the fresh row, or null when the server couldn't be asked.
  const followServerSession = async (sessionId: string): Promise<ExecutionSession | null> => {
    const dto = await studySessionsService.getById(Number(sessionId)).catch(() => null);
    const row = sessionsRef.current.find((s) => s.id === sessionId);
    if (!dto || !row) return null;
    const fresh = studySessionToExecutionSession(dto, row.taskId, row.title);
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, ...fresh } : s)));
    if (fresh.status !== "active") {
      clearSessionClock(sessionId);
      const clock = useSessionTimerStore.getState();
      if (clock.session?.sessionId === sessionId) clock.clear();
    }
    queryClient.invalidateQueries({ queryKey: ["execution-board"] });
    queryClient.invalidateQueries({ queryKey: ACTIVE_STUDY_SESSION_KEY });
    return fresh;
  };

  // Sessions the floating timer found stopped on the server: their rows
  // follow the server, and the ticker below won't put them back on the clock.
  const stoppedOnServer = useRef(new Set<string>());
  useEffect(
    () =>
      onSessionStoppedOnServer((sessionId) => {
        stoppedOnServer.current.add(sessionId);
        void followServerSession(sessionId);
      }),
    // followServerSession reads refs and stable setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const startSession = async (sessionId: string) => {
    const running = sessionsRef.current.find((s) => s.status === "active" && s.id !== sessionId);
    const previous = sessionsRef.current.find((s) => s.id === sessionId)?.status ?? "idle";
    stoppedOnServer.current.delete(sessionId);

    setSessionStatus(sessionId, "active");
    if (running) setSessionStatus(running.id, "paused");

    const starting = sessionsRef.current.find((s) => s.id === sessionId);
    const startingElapsed = starting?.elapsedSeconds ?? (starting?.actualMinutes ?? 0) * 60;
    saveSessionClock(sessionId, startingElapsed, true);
    if (running) saveSessionClock(running.id, running.elapsedSeconds ?? running.actualMinutes * 60, false);

    // From here on the app-wide clock (GlobalSessionTimer) times it.
    if (starting) {
      useSessionTimerStore.getState().start(runningSessionFor(starting), startingElapsed);
    }

    sessionRequests.current += 1;
    // The whole round-trip is tracked, so a stop pressed meanwhile (here or
    // on the floating timer) waits for it instead of racing it.
    const request = (async () => {
      if (running) {
        // Only one session runs at a time. If the server refuses this pause
        // the session most likely isn't running there any more — follow its
        // record and carry on starting the new one rather than giving up.
        try {
          await waitForSessionStart(running.id);
          await studySessionsService.pause(Number(running.id));
          await refetchBoard(running.taskId);
        } catch {
          await followServerSession(running.id);
        }
        // The refetch re-seeded the list; put the one we're starting back to
        // active so the ticker picks it up.
        setSessionStatus(sessionId, "active");
      }
      return studySessionsService.start(Number(sessionId));
    })();
    trackSessionStart(sessionId, request);

    try {
      await request;
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      // Now running on the server — /active says so, and the break line and
      // any extra-minutes timer hide.
      queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
      queryClient.invalidateQueries({ queryKey: ACTIVE_STUDY_SESSION_KEY });
    } catch (error) {
      setSessionStatus(sessionId, previous);
      useSessionTimerStore.getState().clear();
      toastApiError(t("تعذر بدء الجلسة", "Couldn't start the session"), error);
      // Whatever the server holds now is what the rows should show.
      void followServerSession(sessionId);
    } finally {
      sessionRequests.current -= 1;
    }
  };

  const pauseSession = async (sessionId: string) => {
    const pausing = sessionsRef.current.find((s) => s.id === sessionId);
    const elapsed = pausing?.elapsedSeconds ?? (pausing?.actualMinutes ?? 0) * 60;
    // Whether this session is the one on the app-wide clock decides what
    // has to be put back if the server refuses the pause.
    const onGlobalClock = useSessionTimerStore.getState().session?.sessionId === sessionId;

    setSessionStatus(sessionId, "paused");
    if (pausing) saveSessionClock(sessionId, elapsed, false);
    if (onGlobalClock) useSessionTimerStore.getState().clear();

    sessionRequests.current += 1;
    try {
      // Stopped right after starting: let the start land first, or the
      // server refuses a pause for a session it hasn't started yet.
      if ((await waitForSessionStart(sessionId)) === "failed") return;
      await studySessionsService.pause(Number(sessionId));
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      queryClient.invalidateQueries({ queryKey: ACTIVE_STUDY_SESSION_KEY });
      // The server closed the worked part and opened a new session for the
      // remaining time — show that, and complete the task if nothing is left.
      await refetchBoard(pausing?.taskId);
    } catch (error) {
      // The request failed, but that doesn't mean the session is still
      // running — it may already have been paused or ended server-side, in
      // which case reverting to "active" is what makes it look unstoppable.
      // Ask the server about this very session and follow what it says.
      const fresh = await followServerSession(sessionId);
      if (fresh && fresh.status !== "active") {
        if (fresh.status === "missed") {
          toast.info(t("توقفت هذه الجلسة على الخادم وأصبحت فائتة — أكّدها أو احذفها", "This session stopped on the server and is now missed. Confirm it or delete it"));
        }
        return;
      }
      toastApiError(t("تعذر إيقاف الجلسة مؤقتًا", "Couldn't pause the session"), error);

      // Still running there, so put the whole UI back that way — row, stored
      // clock and floating box together.
      setSessionStatus(sessionId, "active");
      saveSessionClock(sessionId, elapsed, true);
      if (onGlobalClock && pausing) {
        useSessionTimerStore.getState().start(runningSessionFor(pausing), elapsed);
      }
    } finally {
      sessionRequests.current -= 1;
    }
  };

  // Adds the session and leaves it idle: the user opens the card to rename
  // it or set its duration, then presses play to actually start it. It's
  // named after its task and lasts the preferred session length
  // (pomodoroWorkingMinutes), so the list reads well without editing.
  const addSessionForTask = async (task: ExecutionTask) => {
    const description = task.title;

    try {
      const created = await studySessionsService.create({
        studyPlanId: Number(task.id),
        date: data?.day.date ?? boardDate ?? "",
        description,
        durationInMinutes: sessionMinutes,
        goalCategoryId: task.goalCategoryId,
      });

      const session = studySessionToExecutionSession(created, task.id, description);
      setSessions((prev) => [
        ...prev,
        {
          ...session,
          // The backend numbers it; if the response didn't say, it goes last.
          orderInPlan:
            session.orderInPlan ??
            Math.max(0, ...prev.filter((s) => s.taskId === task.id).map((s) => s.orderInPlan ?? 0)) + 1,
          sessionDurationMinutes: session.sessionDurationMinutes || sessionMinutes,
          actualMinutes: 0,
          elapsedSeconds: 0,
          status: "idle",
        },
      ]);
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
    } catch {
      toast.error(t("تعذر إنشاء الجلسة", "Couldn't create the session"));
    }
  };

  // Hides the extra-minutes timer straight away; the server agrees once the
  // request lands (its next answer is a 204). Returns how to bring it back if
  // the request fails — by asking the server again, since putting the old
  // answer back would restart its count from when it was fetched.
  const hideExtra = () => {
    queryClient.setQueryData(ADDITIONAL_TIME_KEY, null);
    return () => queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
  };

  // Credits the extra minutes to the session (PUT add-time), which also
  // switches the timer off. Whole minutes only: the server takes at most
  // what really passed.
  const saveOvertime = async (sessionId: string) => {
    if (sessionId !== extraSessionId) return;
    // Saving is allowed at any point: the server settles the seconds itself
    // (a part over 20 s makes a minute), so this proposes the same figure.
    const minutesToAdd = extraMinutesFor(extraSeconds);
    const before = sessionsRef.current.find((s) => s.id === sessionId);

    const restore = hideExtra();
    // → under 21 s the server refuses add-time (400): nothing to add, just close the timer
    if (minutesToAdd === 0) {
      try {
        await studySessionsService.ignoreAdditionalTime(Number(sessionId));
        queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
        toastSuccess("تم الحفظ — أقل من 21 ثانية لا تُحتسب دقيقة", "Saved. Under 21 seconds doesn't count as a minute");
      } catch (error) {
        restore();
        toastApiError(t("تعذر حفظ الوقت الإضافي", "Couldn't save the extra time"), error);
      }
      return;
    }
    try {
      const updated = await studySessionsService.addTime(Number(sessionId), minutesToAdd);
      // What the server actually added (its new duration), not what was asked.
      const added =
        before && typeof updated?.durationInMinutes === "number"
          ? Math.max(0, updated.durationInMinutes - before.sessionDurationMinutes)
          : minutesToAdd;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                sessionDurationMinutes: s.sessionDurationMinutes + added,
                actualMinutes: s.actualMinutes + added,
                elapsedSeconds: (s.elapsedSeconds ?? s.actualMinutes * 60) + added * 60,
              }
            : s,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      queryClient.invalidateQueries({ queryKey: ["execution-board"] });
      queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
      if (added > 0)
        toastSuccess(`تمت إضافة ${formatMinutes(added)} إلى الجلسة`, `Added ${formatMinutes(added)} to the session`);
      else toastSuccess("تم الحفظ — أقل من 21 ثانية لا تُحتسب دقيقة", "Saved. Under 21 seconds doesn't count as a minute");
    } catch (error) {
      // Bring the timer back so nothing the student worked is lost.
      restore();
      toastApiError(t("تعذر حفظ الوقت الإضافي", "Couldn't save the extra time"), error);
    }
  };

  // "Don't add them" — PUT ignore-additional-time; the timer never shows
  // again for that session.
  const dismissOvertime = async (sessionId: string) => {
    const restore = hideExtra();
    try {
      await studySessionsService.ignoreAdditionalTime(Number(sessionId));
      queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
    } catch (error) {
      restore();
      toastApiError(t("تعذر تجاهل الوقت الإضافي", "Couldn't dismiss the extra time"), error);
    }
  };

  // Start a break after `sessionId`, optionally with time already on the
  // clock. Only the day's most recently finished session can be followed by
  // a break, only once, and only one break runs at a time. A running session
  // is paused first — you can't do both.
  // The break's length is up: its own chime and a notification, once per
  // break — and only when it runs out while being watched, not for a break
  // restored after a reload that was already long over.
  const breakRungFor = useRef<string | null>(null);
  const stopBreakRingRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!breakTimer || !breakMinutes || breakMinutes <= 0) return;
    const over = breakTimer.elapsedSeconds - breakMinutes * 60;
    if (over < 0 || over > 5 || breakRungFor.current === breakTimer.afterSessionId) return;
    breakRungFor.current = breakTimer.afterSessionId;
    stopBreakRingRef.current?.();
    stopBreakRingRef.current = startBreakRing();
    notifyBreakFinished();
  }, [breakTimer, breakMinutes]);
  // Leaving the page stops it.
  useEffect(() => () => stopBreakRingRef.current?.(), []);

  const startBreak = async (sessionId: string, initialSeconds = 0) => {
    // Starting a break is a click — the moment the browser lets the page
    // unlock sound and ask for notifications.
    primeSessionAlerts();
    const session = sessionsRef.current.find((s) => s.id === sessionId);
    if (
      !session ||
      session.breakCompleted ||
      breakTimer ||
      sessionId !== lastCompletedSessionId(sessionsRef.current)
    ) {
      return;
    }

    const running = sessionsRef.current.find((s) => s.status === "active");
    if (running) void pauseSession(running.id);
    setBreakTimer({ afterSessionId: sessionId, elapsedSeconds: initialSeconds });

    setBreakRequests((n) => n + 1);
    try {
      const started = await studySessionsService.breakStart(Number(sessionId));
      queryClient.invalidateQueries({ queryKey: ACTIVE_STUDY_SESSION_KEY });
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, breakStartTime: started?.breakStartTime ?? new Date().toISOString() }
            : s,
        ),
      );
    } catch (error) {
      setBreakTimer((current) => (current?.afterSessionId === sessionId ? null : current));
      setBreakHeadStart(sessionId, 0);
      toastApiError(t("تعذر بدء الاستراحة", "Couldn't start the break"), error);
    } finally {
      setBreakRequests((n) => n - 1);
    }
  };

  // Ending the break (break-end) records it on the session it followed —
  // isBreakCompleted turns true, and that session offers no break again.
  const stopBreak = async () => {
    stopBreakRingRef.current?.();
    stopBreakRingRef.current = null;
    const finishing = breakTimer;
    setBreakTimer(null);
    if (!finishing) return;

    const session = sessionsRef.current.find((s) => s.id === finishing.afterSessionId);
    if (!session || session.breakCompleted) return;

    setSessions((prev) =>
      prev.map((s) => (s.id === session.id ? { ...s, breakCompleted: true } : s)),
    );

    setBreakRequests((n) => n + 1);
    try {
      const ended = await studySessionsService.breakEnd(Number(session.id));
      setBreakHeadStart(session.id, 0);
      // So a GET /active answer from before the end can't bring the break back.
      queryClient.invalidateQueries({ queryKey: ACTIVE_STUDY_SESSION_KEY });
      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id ? { ...s, breakCompleted: ended?.isBreakCompleted ?? true } : s,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["execution-board"] });
    } catch (error) {
      // Still running as far as the server knows — put the clock back.
      setSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, breakCompleted: false } : s)),
      );
      setBreakTimer((current) => current ?? finishing);
      toastApiError(t("تعذر إنهاء الاستراحة", "Couldn't end the break"), error);
    } finally {
      setBreakRequests((n) => n - 1);
    }
  };

  // Spend the bonus as rest instead of saving it: the break clock starts
  // from where the bonus left off (3:20 of bonus → break already at 3:20).
  // Starting the break switches the server's timer off by itself.
  const spendOvertimeAsBreak = async (sessionId: string) => {
    if (sessionId !== extraSessionId) return;
    hideExtra();
    setBreakHeadStart(sessionId, extraSeconds);
    await startBreak(sessionId, extraSeconds);
    // Started or refused, the server's next answer decides whether the
    // timer is still there.
    queryClient.invalidateQueries({ queryKey: ADDITIONAL_TIME_KEY });
  };

  const toggleSession = (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    // A missed session is confirmed or deleted, never restarted.
    if (!target || target.status === "completed" || target.status === "missed") return;

    // Sound and notifications can only be enabled from a user gesture, so
    // this click is where they get unlocked.
    if (target.status !== "active") primeSessionAlerts();
    void (target.status === "active" ? pauseSession(sessionId) : startSession(sessionId));
  };



  // The backend ended this session as Missed (the app was closed or crashed
  // while it ran); the student says they did finish it. It then counts like
  // any completed session — and may complete the task.
  const confirmMissedSession = async (sessionId: string) => {
    const target = sessionsRef.current.find((s) => s.id === sessionId);
    if (!target || target.status !== "missed") return;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, status: "completed", endTime: new Date().toISOString() } : s,
      ),
    );

    try {
      await studySessionsService.confirmCompleted(Number(sessionId));
      toastSuccess("تم تأكيد الجلسة", "Session confirmed");
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      await refetchBoard(target.taskId);
    } catch (error) {
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, status: "missed", endTime: target.endTime } : s)),
      );
      toastApiError(t("تعذر تأكيد الجلسة", "Couldn't confirm the session"), error);
    }
  };

  // Each field in the expanded card saves on blur, so only what actually
  // changed goes in the PUT. Returns false when the change was refused, so
  // the card can put its fields back.
  const updateSession = (
    sessionId: string,
    changes: { title?: string; durationMinutes?: number; notes?: string },
  ): boolean => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return false;

    // A session already under way can't be shortened below the time spent
    // in it — the running one's figure comes from the app-wide clock.
    if (changes.durationMinutes && (target.status === "active" || target.status === "paused")) {
      const clock = useSessionTimerStore.getState();
      const spentSeconds =
        clock.session?.sessionId === sessionId
          ? elapsedSecondsOf(clock)
          : target.elapsedSeconds ?? target.actualMinutes * 60;
      if (changes.durationMinutes * 60 < spentSeconds) {
        toast.error(
          t(
            `لا يمكن أن تكون مدة الجلسة أقل من الوقت الذي قضيته فيها (${formatMinutes(Math.ceil(spentSeconds / 60))})`,
            `The session can't be shorter than the time you spent in it (${formatMinutes(Math.ceil(spentSeconds / 60))})`,
          ),
        );
        return false;
      }
    }

    const title = changes.title?.trim();
    const nextTitle = title && title !== target.title ? title : undefined;
    const nextDuration =
      changes.durationMinutes && changes.durationMinutes > 0 &&
      changes.durationMinutes !== target.sessionDurationMinutes
        ? changes.durationMinutes
        : undefined;
    // Notes, unlike the title, may legitimately be cleared.
    const notes = changes.notes?.trim();
    const nextNotes = notes !== undefined && notes !== (target.notes ?? "").trim() ? notes : undefined;

    if (nextTitle === undefined && nextDuration === undefined && nextNotes === undefined) return true;

    // The floating box times the running session against its length, so it
    // has to count towards the new one — not stop at the old.
    if (nextDuration !== undefined) {
      useSessionTimerStore.getState().setDuration(sessionId, nextDuration * 60);
    }

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              title: nextTitle ?? s.title,
              sessionDurationMinutes: nextDuration ?? s.sessionDurationMinutes,
              notes: nextNotes ?? s.notes,
            }
          : s,
      ),
    );

    void studySessionsService.update(Number(sessionId), {
      ...(nextTitle !== undefined ? { description: nextTitle } : {}),
      ...(nextDuration !== undefined ? { durationInMinutes: nextDuration } : {}),
      ...(nextNotes !== undefined ? { notes: nextNotes ? [nextNotes] : [] } : {}),
    })
      .then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
      .catch((error) => {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  title: target.title,
                  sessionDurationMinutes: target.sessionDurationMinutes,
                  notes: target.notes,
                }
              : s,
          ),
        );
        if (nextDuration !== undefined) {
          useSessionTimerStore.getState().setDuration(sessionId, target.sessionDurationMinutes * 60);
        }
        toastApiError(t("تعذر حفظ تعديلات الجلسة", "Couldn't save the session changes"), error);
      });
    return true;
  };

  const deleteSession = (sessionId: string) => {
    const index = sessions.findIndex((s) => s.id === sessionId);
    const target = sessions[index];
    if (!target) return;

    setSessionPendingDelete(null);

    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    clearSessionClock(sessionId);

    void studySessionsService.remove(Number(sessionId))
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["study-plans"] });
        toastSuccess("تم حذف الجلسة", "Session deleted");
      })
      .catch(() => {
        setSessions((prev) => {
          const next = [...prev];
          next.splice(index, 0, target);
          return next;
        });
        toast.error(t("تعذر حذف الجلسة", "Couldn't delete the session"));
      });
  };

  const startRevision = (task: ExecutionTask) => {
    if (!task.quizLink) return;
    const { subjectIdSlug, lessonId, category } = task.quizLink;
    router.push(`/subjects/${subjectIdSlug}/${lessonId}/quiz?category=${encodeURIComponent(category)}`);
  };

  const postponeTask = (task: ExecutionTask) => {
    // The calendar's next day — next week's first day when this is the
    // week's last.
    if (!boardDate) return;
    const tomorrowDate = new Date(`${boardDate}T00:00:00`);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const targetDate = dateOnly(tomorrowDate);
    const targetDayIndex = tomorrowDate.getDay() + 1;

    // Tomorrow may already have tasks in the focus slots — the moved task
    // takes the first free one there (or none), the way adding a task
    // does, instead of carrying today's slot along and duplicating stars.
    const movedWithFreeSlot = async () => {
      const tomorrow = await studyPlansService.filter({
        duration: StudyPlanDuration.CustomRange,
        startDate: targetDate,
        endDate: targetDate,
      });
      const priority = nextFreePrioritySlot(
        tomorrow.items.filter((item) => item.date === targetDate).map((item) => item.priority),
      );
      return studyPlansService.update(Number(task.id), { date: targetDate, priority });
    };

    void movedWithFreeSlot().then(async () => {
      // Today closes the gap the task left: the remaining tasks move up by
      // position, exactly as reordering would number them.
      const remaining = sortByPriority(tasks.filter((t) => t.id !== task.id)).map((t, index) => ({
        ...t,
        priority: priorityForPosition(index),
      }));
      setTasks(remaining);
      setSessions((prev) => prev.filter((s) => s.taskId !== task.id));
      toastSuccess("تم إرسال المهمة إلى الغد", "Task moved to tomorrow");
      await Promise.all(
        remaining
          .filter((t) => t.priority !== tasks.find((item) => item.id === t.id)?.priority)
          .map((t) => studyPlansService.update(Number(t.id), { priority: t.priority })),
      ).catch(() => toast.error(t("تعذر إعادة ترتيب أولويات اليوم", "Couldn't reorder today's priorities")));
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      queryClient.invalidateQueries({ queryKey: ["execution-board", targetDayIndex] });
    }).catch((error) => {
      // A 400 is the server refusing the move (e.g. today's task while
      // "block until plan is completed" is on): nothing moved, so the task
      // stays on this day. Otherwise keep it visible on tomorrow's board.
      if (getApiErrorStatus(error) !== 400) addPostponedTask(targetDayIndex, { ...task, completed: false });
      if (!isAuthGateError(error)) toast.error(studyPlanErrorMessage(error, t("تعذر إرسال المهمة إلى الغد", "Couldn't move the task to tomorrow")));
    });
  };

  const deleteTask = (task: ExecutionTask) => {
    if (!window.confirm(t("هل تريد حذف هذه المهمة؟", "Delete this task?"))) return;
    void studyPlansService.remove(Number(task.id)).then(() => {
      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      setSessions((prev) => prev.filter((session) => session.taskId !== task.id));
      queryClient.invalidateQueries({ queryKey: ["study-plans"] });
      toastSuccess("تم حذف المهمة", "Task deleted");
    // Refused (e.g. today's task while the block is on): the task stays.
    }).catch((error) => {
      if (!isAuthGateError(error)) toast.error(studyPlanErrorMessage(error, t("تعذر حذف المهمة", "Couldn't delete the task")));
    });
  };

  const reorderTasks = (draggedId: string, targetId: string) => {
    setTasks((previous) => {
      const next = [...previous];
      const from = next.findIndex((task) => task.id === draggedId);
      const to = next.findIndex((task) => task.id === targetId);
      if (from < 0 || to < 0) return previous;
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      // Position is priority: the first three rows take slots 1, 2, 3 and
      // the rest lose their stars.
      const prioritized = next.map((task, index) => ({
        ...task,
        priority: priorityForPosition(index),
      }));
      void Promise.all(
        prioritized
          .filter((task) => task.priority !== previous.find((item) => item.id === task.id)?.priority)
          .map((task) => studyPlansService.update(Number(task.id), { priority: task.priority })),
      ).then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
        .catch(() => toast.error(t("تعذر حفظ ترتيب الأولويات", "Couldn't save the priority order")));
      return prioritized;
    });
  };

  const saveTaskFromDialog = (nextTask: ExecutionTask, createdSessions: ExecutionSession[]) => {
    const existing = tasks.find((task) => task.id === nextTask.id);

    if (existing) {
      // Edits keep whatever priority the backend already has for the task.
      setTasks((previous) =>
        sortByPriority(previous.map((task) => (task.id === nextTask.id ? { ...nextTask, priority: existing.priority } : task))),
      );
      // A duration change makes the server rebuild the task's sessions —
      // swap ours for the ones it returned so the clocks match.
      if (createdSessions.length > 0) {
        setSessions((previous) => [
          ...previous.filter((s) => s.taskId !== nextTask.id),
          ...createdSessions,
        ]);
      }
      setEditingTask(null);
      return;
    }

    // A new task takes the first free focus slot, and that goes to the
    // backend right away so a reload shows the same stars.
    const priority = nextFreePriority(tasks);
    const created = { ...nextTask, priority };
    setTasks((previous) => sortByPriority([...previous, created]));
    // The backend already generated this task's sessions — show them now
    // rather than after the next refetch.
    if (createdSessions.length > 0) {
      setSessions((previous) => [
        ...previous.filter((s) => s.taskId !== created.id),
        ...createdSessions,
      ]);
    }
    setEditingTask(null);

    if (priority > 0) {
      void studyPlansService.update(Number(created.id), { priority })
        .then(() => queryClient.invalidateQueries({ queryKey: ["study-plans"] }))
        .catch(() => toast.error(t("تعذر حفظ أولوية المهمة", "Couldn't save the task priority")));
    }
  };

  if (isLoading) {
    // The header (and its arrows) stays put while the day loads, so paging
    // through days doesn't blank the page.
    const loadingDay = weekData.find((day) => day.index === dayIndex);
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 px-4 py-8">
        <div className="max-w-6xl mx-auto flex flex-col gap-8">
          <ExecutionBoardHeader
            dayName={loadingDay?.dayName ?? ""}
            date={boardDate ?? ""}
            onPreviousDay={() => goToDay(-1)}
            onNextDay={() => goToDay(1)}
          />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("جاري تحميل لوحة التنفيذ...", "Loading the execution board...")}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-10 text-center">
        <p className="text-zinc-500 dark:text-zinc-400">{t("لم يتم العثور على هذا اليوم", "This day wasn't found")}</p>
        <Link href="/planner" className="text-blue-600 dark:text-blue-400 font-medium">
          {t("العودة إلى المخطط", "Back to the planner")}
        </Link>
      </div>
    );
  }

  const tasksCompleted = tasks.filter((t) => t.completed).length;
  // Without the server's numbers, count only sessions actually finished —
  // not every session planned in the day's tasks.
  const doneSessions = sessions.filter((s) => s.status === "completed");
  const totalSessions = dayPerformance?.completedSessionsCount ?? doneSessions.length;
  const totalStudyMinutes = dayPerformance?.productiveMinutes ?? doneSessions.reduce((sum, s) => sum + s.actualMinutes, 0);

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 px-4 py-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        <ExecutionBoardHeader
          // From weekData, not the cached copy: its dayName getter follows the language toggle.
          dayName={weekData.find((day) => day.index === dayIndex)?.dayName ?? data.day.dayName}
          date={data.day.date}
          outputs={{
            tasksCompleted,
            totalTasks: tasks.length,
            totalSessions,
            totalStudyMinutes,
            quizAccuracy: data.detail.outputs.quizAccuracy,
          }}
          onPreviousDay={() => goToDay(-1)}
          onNextDay={() => goToDay(1)}
        />

        {/* Two columns: the day's tasks, and its spaced-repetition reviews
            beside them (stacked on narrow screens). */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-h-10 items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("مهام اليوم", "Today's tasks")}</h2>
          <button
            type="button"
            onClick={() => setIsAddTaskOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800"
          >
            <span className="text-xl leading-none">+</span>
            {t("إضافة مهمة", "Add task")}
          </button>
        </div>

        <ExecutionTaskList
          title=""
          tasks={tasks}
          sessionsByTaskId={sessionsByTaskId}
          breakMinutes={breakMinutes}
          onToggleComplete={toggleTaskComplete}
          onAddSession={addSessionForTask}
          onAddCompletedSession={setCompletedSessionTask}
          onToggleSession={toggleSession}
          onConfirmMissedSession={(sessionId) => void confirmMissedSession(sessionId)}
          onSaveOvertime={(sessionId) => void saveOvertime(sessionId)}
          onDismissOvertime={(sessionId) => void dismissOvertime(sessionId)}
          onSpendOvertimeAsBreak={(sessionId) => void spendOvertimeAsBreak(sessionId)}
          breakTimer={breakTimer}
          breakSessionId={breakSessionId}
          onStartBreak={(sessionId) => void startBreak(sessionId)}
          onStopBreak={() => void stopBreak()}
          onUpdateSession={updateSession}
          onDeleteSession={(sessionId) =>
            setSessionPendingDelete(sessions.find((s) => s.id === sessionId) ?? null)
          }
          onStartRevision={startRevision}
          onPostpone={postponeTask}
          onNotesChange={updateTaskNotes}
          onEdit={setEditingTask}
          onDelete={deleteTask}
          onDropTask={reorderTasks}
        />
        </div>

        <SpacedRepetitionColumn date={data.day.date} />
        </div>

        {sessionPendingDelete && (
          <ConfirmDialog
            title={t("هل تريد حذف هذه الجلسة؟", "Delete this session?")}
            description={t(`سيتم حذف "${sessionPendingDelete.title}" نهائيًا.`, `"${sessionPendingDelete.title}" will be deleted for good.`)}
            confirmLabel={t("حذف", "Delete")}
            onConfirm={() => deleteSession(sessionPendingDelete.id)}
            onClose={() => setSessionPendingDelete(null)}
          />
        )}

        {completedSessionTask && (
          <AddCompletedSessionDialog
            task={completedSessionTask}
            boardDate={data.day.date}
            defaultMinutes={sessionMinutes}
            onCreated={() => {
              void refetchBoard(completedSessionTask.id);
              void queryClient.invalidateQueries({ queryKey: ["study-plans", "performance"] });
            }}
            onClose={() => setCompletedSessionTask(null)}
          />
        )}

        {(isAddTaskOpen || editingTask) && (
          <AddTaskDialog
            date={data.day.date}
            task={editingTask ?? undefined}
            onClose={() => { setIsAddTaskOpen(false); setEditingTask(null); }}
            onCreated={saveTaskFromDialog}
          />
        )}

        <div className="hidden">
          {tasks.length}
        </div>

      </div>
    </div>
  );
};

// Keyed by the day, so moving to another day with the arrows starts it
// fresh — a break, dialog or draft from the previous day doesn't carry over.
const ExecutionBoardRoute = () => {
  const params = useParams();
  const searchParams = useSearchParams();
  return <ExecutionBoardPage key={`${String(params.dayIndex)}:${searchParams.get("week") ?? "0"}`} />;
};

export default ExecutionBoardRoute;
