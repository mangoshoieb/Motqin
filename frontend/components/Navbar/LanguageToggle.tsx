"use client";

import { cn } from "@/app/lib/utils";
import { LANGUAGES } from "@/app/lib/appearance";
import { useAppearanceStore } from "@/app/lib/appearance.store";
import { useI18n } from "@/app/hooks/useI18n";

// AR | EN in the navbar. Switches the texts and the direction at once; the
// account's copy (PUT /users/me/language) follows in the background
// (LanguageSync).
export default function LanguageToggle({ className }: { className?: string }) {
  const { lang, t } = useI18n();
  const setLanguage = useAppearanceStore((s) => s.setLanguage);

  return (
    <div
      role="radiogroup"
      aria-label={t("لغة التطبيق", "App language")}
      // Same order in both directions, so the switch doesn't jump under the
      // pointer when the page flips.
      dir="ltr"
      className={cn(
        "flex shrink-0 items-center rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900",
        className,
      )}
    >
      {LANGUAGES.map((option) => {
        const selected = lang === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => {
              if (!selected) setLanguage(option.value);
            }}
            className={cn(
              "rounded-[10px] px-2 py-1 text-xs font-bold tracking-wide transition-colors",
              selected
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-50"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
            )}
          >
            {option.short}
          </button>
        );
      })}
    </div>
  );
}
