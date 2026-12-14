"use client";

import { RefreshCw } from "lucide-react";
import { useI18n } from "@/app/hooks/useI18n";

/** A board's tasks failed to load: the reason + a retry button. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-full border border-red-300 px-3 py-1 font-bold transition hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/40"
      >
        <RefreshCw size={14} />
        {t("إعادة المحاولة", "Retry")}
      </button>
    </div>
  );
}
