"use client";

import { useEffect } from "react";
import { useAppearanceStore } from "@/app/lib/appearance.store";

// Keeps <html data-text-size> in step with the saved text size — on load and
// whenever it changes, in this tab or another one. (I18nProvider looks after
// <html lang dir>.)
export default function AppearanceSync() {
  const textSize = useAppearanceStore((s) => s.textSize);

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
  }, [textSize]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === useAppearanceStore.persist.getOptions().name) {
        void useAppearanceStore.persist.rehydrate();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return null;
}
