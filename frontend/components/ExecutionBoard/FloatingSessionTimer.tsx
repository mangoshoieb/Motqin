"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import { CheckCircle2, ExternalLink, GripVertical, Minimize2, Pause, Timer, X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { RING_SECONDS } from "@/app/lib/session-alerts";
import { useI18n } from "@/app/hooks/useI18n";

// mm:ss, or h:mm:ss from an hour up (1:59:59, not 119:59).
const formatClock = (totalSeconds: number) => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const pad = (value: number) => value.toString().padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
};

// Where the box was dragged to, as an offset from its resting corner. Kept
// in localStorage so it stays put across pages and reloads.
const POSITION_KEY = "motqin:session-timer-position";
// The gap it keeps from the edges of the screen, matching its resting inset.
const MARGIN = 24;
const EDGE = 8;
// Whether the student shrank the box to just its circle — remembered too.
const MINIMIZED_KEY = "motqin:session-timer-minimized";
// One easing for every part of minimizing / restoring.
const RESIZE_TRANSITION = { duration: 0.35, ease: [0.32, 0.72, 0, 1] as const };

interface FloatingSessionTimerProps {
  title: string;
  taskTitle?: string;
  durationSeconds: number;
  elapsedSeconds: number;
  finished: boolean;
  // Seconds since the clock ran out — while under RING_SECONDS the box
  // keeps pulsing along with the chime.
  finishedForSeconds: number;
  // Where the session's board is, for the link shown on other pages.
  boardHref: string;
  onPause: () => void;
  onDismiss: () => void;
}

/**
 * The countdown pinned to the corner of every page while a session is on
 * the clock. Blue and ticking while it runs; when time is up it turns green,
 * pulses with the chime, and stays until dismissed. It can be dragged
 * anywhere on the screen and remembers where it was left.
 */
export const FloatingSessionTimer = ({
  title,
  taskTitle,
  durationSeconds,
  elapsedSeconds,
  finished,
  finishedForSeconds,
  boardHref,
  onPause,
  onDismiss,
}: FloatingSessionTimerProps) => {
  const { t } = useI18n();
  const pathname = usePathname();
  const onBoard = pathname === boardHref.split("?")[0];
  const remaining = Math.max(0, durationSeconds - elapsedSeconds);
  const progress = durationSeconds > 0 ? Math.min(1, elapsedSeconds / durationSeconds) : 0;
  const ringing = finished && finishedForSeconds < RING_SECONDS;

  const radius = 33;
  const circumference = 2 * Math.PI * radius;

  // Minimized: only the circle shows. Pressing it then brings the box back
  // rather than pausing — stopping takes a second, deliberate click. A
  // finished session always shows in full.
  const [minimized, setMinimized] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(MINIMIZED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const compact = minimized && !finished;
  const changeMinimized = (next: boolean) => {
    setMinimized(next);
    try {
      window.localStorage.setItem(MINIMIZED_KEY, next ? "1" : "0");
    } catch {
      // Storage disabled — it just won't be remembered.
    }
  };

  // Dragging. The offset lives in motion values so it survives the
  // running → finished swap below (which replaces the element).
  const boxRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  // A drag must not fire the pause button underneath the pointer.
  const draggedRef = useRef(false);

  // How far the offset may go before the box leaves the screen. Measured,
  // so it is recomputed whenever the box changes size or the window does.
  const [limits, setLimits] = useState<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }>();

  // Where the user actually wants it. What's applied is this clamped to the
  // screen — kept apart so a transient measurement (a pane still laying out,
  // a narrow phone) can't overwrite the choice: widen the window and the box
  // goes back where it was put.
  const desired = useRef({ x: 0, y: 0 });

  const measureAndClamp = useCallback(() => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;

    const next = {
      left: EDGE - MARGIN,
      right: Math.max(EDGE - MARGIN, window.innerWidth - box.width - MARGIN - EDGE),
      top: -Math.max(0, window.innerHeight - box.height - MARGIN - EDGE),
      bottom: MARGIN - EDGE,
    };
    setLimits(next);
    x.set(Math.min(next.right, Math.max(next.left, desired.current.x)));
    y.set(Math.min(next.bottom, Math.max(next.top, desired.current.y)));
  }, [x, y]);

  // Restore where it was left. Mount only — after that the offset is the
  // drag's business.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(POSITION_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { x?: number; y?: number };
        desired.current = {
          x: typeof saved.x === "number" ? saved.x : 0,
          y: typeof saved.y === "number" ? saved.y : 0,
        };
      }
    } catch {
      // Storage disabled or corrupt — it just starts in its corner.
    }
    measureAndClamp();
  }, [measureAndClamp]);

  // Keep it on screen as the window resizes and as the box itself changes
  // size (it grows when the session finishes, and titles differ in length).
  useEffect(() => {
    window.addEventListener("resize", measureAndClamp);
    const observer = new ResizeObserver(measureAndClamp);
    if (boxRef.current) observer.observe(boxRef.current);
    return () => {
      window.removeEventListener("resize", measureAndClamp);
      observer.disconnect();
    };
  }, [measureAndClamp, finished]);

  const savePosition = () => {
    desired.current = { x: x.get(), y: y.get() };
    measureAndClamp();
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify(desired.current));
    } catch {
      // Not worth surfacing — the box simply forgets where it was.
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        key={finished ? "finished" : "running"}
        ref={boxRef}
        role="status"
        aria-live="polite"
        drag
        dragMomentum={false}
        dragElastic={0}
        dragConstraints={limits}
        style={{ x, y }}
        onPointerDown={() => {
          draggedRef.current = false;
        }}
        onDragStart={() => {
          draggedRef.current = true;
        }}
        onDragEnd={savePosition}
        // Minimizing and restoring change the box gradually: its padding and
        // corners here, the circle's size and the details' width below — all
        // on the same easing, so the box shrinks and grows as one piece.
        // (x/y belong to the drag.)
        initial={{ opacity: 0, scale: 0.95, borderRadius: 24, padding: compact ? 8 : 16 }}
        animate={{
          opacity: 1,
          scale: ringing ? [1, 1.05, 1] : 1,
          borderRadius: compact ? 40 : 24,
          padding: compact ? 8 : 16,
        }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{
          default: RESIZE_TRANSITION,
          scale: ringing
            ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
            : { type: "spring", stiffness: 380, damping: 32 },
        }}
        className={cn(
          "fixed bottom-6 end-6 z-[60] flex touch-none cursor-grab items-center border shadow-xl backdrop-blur transition-colors duration-500 active:cursor-grabbing",
          finished
            ? "border-emerald-300 bg-emerald-50/95 shadow-emerald-500/30 dark:border-emerald-800 dark:bg-emerald-950/90"
            : "border-blue-200 bg-white/95 shadow-blue-500/15 dark:border-blue-900 dark:bg-zinc-900/95",
        )}
      >
        {finished ? (
          <span className="flex size-[84px] shrink-0 items-center justify-center rounded-full bg-emerald-500 dark:bg-emerald-700 text-white shadow-lg shadow-emerald-500/40">
            <CheckCircle2 size={42} />
          </span>
        ) : (
          <motion.button
            type="button"
            // Shrinks to a smaller circle when minimized.
            initial={false}
            animate={{ width: compact ? 64 : 84, height: compact ? 64 : 84 }}
            transition={RESIZE_TRANSITION}
            onClick={() => {
              // Swallow the click that ends a drag.
              if (draggedRef.current) return;
              // Minimized, the first click only restores the box.
              if (compact) changeMinimized(false);
              else onPause();
            }}
            title={compact ? t("عرض المؤقت", "Show the timer") : t("إيقاف مؤقت", "Pause")}
            aria-label={compact ? t("عرض مؤقت الجلسة", "Show the session timer") : t("إيقاف الجلسة مؤقتًا", "Pause the session")}
            className="relative flex shrink-0 items-center justify-center"
          >
            <svg viewBox="0 0 84 84" className="absolute inset-0 -rotate-90">
              <circle cx="42" cy="42" r={radius} fill="none" strokeWidth="6" className="stroke-zinc-200 dark:stroke-zinc-800" />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="stroke-blue-600 transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            </svg>
            {/* Cross-fade: the pause button, or (minimized) the time left. */}
            <motion.span
              initial={false}
              animate={{ opacity: compact ? 0 : 1, scale: compact ? 0.6 : 1 }}
              transition={RESIZE_TRANSITION}
              className="absolute flex size-14 items-center justify-center rounded-full bg-blue-600 text-white transition-colors hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
            >
              <Pause size={24} />
            </motion.span>
            <motion.span
              initial={false}
              animate={{ opacity: compact ? 1 : 0, scale: compact ? 1 : 0.6 }}
              transition={RESIZE_TRANSITION}
              className={cn(
                "pointer-events-none absolute font-bold tabular-nums text-zinc-900 dark:text-zinc-100",
                // h:mm:ss is wider — a size down so it stays inside the circle.
                remaining >= 3600 ? "text-xs" : "text-sm",
              )}
            >
              {formatClock(remaining)}
            </motion.span>
          </motion.button>
        )}

        {/* The details fold away to nothing (width and the gap before them)
            and come back the same way, so the box narrows and widens
            smoothly instead of jumping. Always mounted for that. */}
        <motion.div
          initial={false}
          animate={{
            width: compact ? 0 : "auto",
            // Height too: the details are taller than the circle, and the
            // minimized box has to come out round (as tall as it's wide).
            height: compact ? 0 : "auto",
            marginInlineStart: compact ? 0 : 16,
            opacity: compact ? 0 : 1,
          }}
          transition={{ ...RESIZE_TRANSITION, opacity: { duration: compact ? 0.15 : 0.3, delay: compact ? 0 : 0.1 } }}
          aria-hidden={compact}
          className="overflow-hidden"
        >
        <div className="flex w-max items-center gap-4">
        <div className="min-w-0">
          <div
            className={cn(
              "flex items-center gap-2 text-base font-semibold",
              finished ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-500 dark:text-zinc-400",
            )}
          >
            <Timer size={18} className={finished ? "text-emerald-600 dark:text-emerald-400" : "text-blue-600 dark:text-blue-400"} />
            {finished ? t("انتهت الجلسة — حان وقت الاستراحة", "Session over — time for a break") : t("جلسة جارية", "Session in progress")}
          </div>
          <div
            className={cn(
              "text-4xl font-bold tabular-nums leading-tight",
              finished ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-900 dark:text-zinc-100",
            )}
          >
            {finished ? formatClock(durationSeconds) : formatClock(remaining)}
          </div>
          <p className="max-w-64 truncate text-[18px] text-zinc-600 dark:text-zinc-300" title={title}>
            {title}
            {taskTitle && taskTitle !== title ? ` · ${taskTitle}` : ""}
          </p>
          {!onBoard && (
            <Link
              href={boardHref}
              // A drag that ends on the link must not navigate.
              onClick={(event) => {
                if (draggedRef.current) event.preventDefault();
              }}
              className="mt-1.5 inline-flex items-center gap-1.5 text-base font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              <ExternalLink size={16} />
              {t("الذهاب إلى لوحة اليوم", "Go to the day board")}
            </Link>
          )}
        </div>

        {finished && (
          <button
            type="button"
            onClick={() => {
              if (draggedRef.current) return;
              onDismiss();
            }}
            title={t("إغلاق", "Close")}
            aria-label={t("إغلاق", "Close")}
            className="-me-1 self-start rounded-full p-1.5 text-emerald-700/70 transition hover:bg-emerald-100 hover:text-emerald-900 dark:hover:text-emerald-300 dark:text-emerald-300/70 dark:hover:bg-emerald-900/50"
          >
            <X size={22} />
          </button>
        )}

        {/* Drag affordance — the whole box drags, this just says so. */}
        <GripVertical
          aria-hidden
          size={20}
          className="shrink-0 self-center text-zinc-300 dark:text-zinc-600"
        />
        </div>
        </motion.div>

        {/* Shrink to just the circle. */}
        <AnimatePresence>
        {!finished && !compact && (
          <motion.button
            key="minimize"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 0.15 } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            type="button"
            onClick={() => {
              if (draggedRef.current) return;
              changeMinimized(true);
            }}
            title={t("تصغير المؤقت", "Minimize the timer")}
            aria-label={t("تصغير المؤقت", "Minimize the timer")}
            className="absolute end-2 top-2 rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <Minimize2 size={14} />
          </motion.button>
        )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};
