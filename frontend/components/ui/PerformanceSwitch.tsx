"use client";

import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";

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
 *
 * Compact — a label and a small switch, sized to sit beside a dialog title.
 */
export function PerformanceSwitch({ checked, onChange, disabled, className }: PerformanceSwitchProps) {
  const { t } = useI18n();
  const label = t("يُحسب في الأداء", "Counts toward performance");
  return (
    <label
      className={cn(
        "inline-flex min-w-0 cursor-pointer items-center gap-2",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <span className="min-w-0 truncate text-xs font-semibold text-zinc-700 dark:text-zinc-200">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
          checked ? "bg-blue-600 dark:bg-blue-700" : "bg-zinc-300 dark:bg-zinc-600",
        )}
      >
        <span
          className={cn(
            "absolute size-4 rounded-full bg-white shadow transition-all",
            // "On" sits at the start edge (right in Arabic, left in English).
            checked ? "start-0.5" : "start-[1.125rem]",
          )}
        />
      </button>
    </label>
  );
}
