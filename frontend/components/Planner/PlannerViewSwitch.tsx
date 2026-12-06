"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";

// Segmented control for switching between the week board and today's
// execution board — self-contained (looks up "today" from weekData) so it
// renders identically wherever it's used.
export const PlannerViewSwitch = () => {
  const { t } = useI18n();
  const pathname = usePathname();
  const isExecution = pathname.startsWith("/planner/execution");
  const todayIndex = new Date().getDay() + 1;

  return (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900 p-1.5">
      <Link
        href="/planner"
        className={cn(
          "px-5 py-2 rounded-xl text-sm font-bold transition-all",
          !isExecution
            ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-800 dark:text-blue-400"
            : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        )}
      >
        {t("خطة الأسبوع", "Week plan")}
      </Link>
      <Link
        href={`/planner/execution/${todayIndex}?week=0`}
        className={cn(
          "px-5 py-2 rounded-xl text-sm font-bold transition-all",
          isExecution
            ? "bg-white text-blue-700 shadow-sm dark:bg-zinc-800 dark:text-blue-400"
            : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        )}
      >
        {t("خطة اليوم", "Day plan")}
      </Link>
    </div>
  );
};
