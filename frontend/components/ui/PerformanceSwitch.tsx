"use client";

import { cn } from "@/app/lib/utils";

interface PerformanceSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * "يُحسب في الأداء" — whether a task counts in the performance numbers and
 * the weekly leaderboard (countsInPerformance, on by default). A task that
 * doesn't count still shows everywhere in the planner.
 */
export function PerformanceSwitch({ checked, onChange, disabled, className }: PerformanceSwitchProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-800/60",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-zinc-800 dark:text-zinc-100">يُحسب في الأداء</span>
        <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
          {checked
            ? "تدخل المهمة وجلساتها في أرقام الأداء وترتيب الأسبوع."
            : "تظهر المهمة في المخطط، لكنها لا تدخل في أرقام الأداء ولا ترتيب الأسبوع."}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label="يُحسب في الأداء"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
          checked ? "bg-blue-600 dark:bg-blue-700" : "bg-zinc-300 dark:bg-zinc-600",
        )}
      >
        <span
          className={cn(
            "absolute size-5 rounded-full bg-white shadow transition-all",
            // RTL: "on" sits at the start (right) edge.
            checked ? "right-0.5" : "right-[1.375rem]",
          )}
        />
      </button>
    </label>
  );
}
