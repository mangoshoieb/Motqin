"use client";

import type { Bilingual } from "@/app/lib/i18n";
import { useI18n } from "@/app/hooks/useI18n";

interface SettingsComingSoonProps {
  // A server page passes both texts.
  title: string | Bilingual;
}

// Shared placeholder for every settings section until its real form lands.
export const SettingsComingSoon = ({ title }: SettingsComingSoonProps) => {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl bg-white border border-zinc-200 p-10 text-center dark:bg-zinc-900 dark:border-zinc-800">
      <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">{t(title)}</h1>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("هذا القسم قيد الإعداد، سيكون متاحًا قريبًا.", "This section is being prepared and will be available soon.")}</p>
    </div>
  );
};
