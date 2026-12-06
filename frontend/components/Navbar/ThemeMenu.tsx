"use client";

import Link from "next/link";
import { Monitor, Moon, Sun, Check, SlidersHorizontal } from "lucide-react";
import { useTheme } from "next-themes";
import { tx } from "@/app/lib/i18n";

import { useI18n } from "@/app/hooks/useI18n";
const themes = [
  {
    value: "light",
    get label() { return tx("فاتح", "Light"); },
    icon: Sun,
  },
  {
    value: "dark",
    get label() { return tx("داكن", "Dark"); },
    icon: Moon,
  },
  {
    value: "system",
    get label() { return tx("مطابقة النظام", "Match system"); },
    icon: Monitor,
  },
] as const;

export default function ThemeSubMenu() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  return (
    <div className="absolute end-full top-0 me-1 w-42 sm:w-56 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
      <div className="py-2">
        {themes.map((item) => {
          const Icon = item.icon;
          const selected = theme === item.value;

          return (
            <button
              key={item.value}
              onClick={() => setTheme(item.value)}
              className="flex w-full items-center justify-between px-3 py-2.5 sm:px-4 sm:py-3 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <div className="flex items-center gap-3">
                <Icon size={18} />
                <span>{item.label}</span>
              </div>

              {selected && (
                <Check
                  size={18}
                  className="text-blue-600 dark:text-blue-400"
                />
              )}
            </button>
          );
        })}
      </div>
      <Link
        href="/settings/appearance"
        className="flex items-center gap-3 border-t border-zinc-200 px-3 py-2.5 text-sm text-zinc-600 transition hover:bg-zinc-100 sm:px-4 sm:py-3 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
      >
        <SlidersHorizontal size={16} />
        <span>{t("خيارات المظهر", "Appearance options")}</span>
      </Link>
    </div>
  );
}