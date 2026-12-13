"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { useAppearanceStore } from "@/app/lib/appearance.store";
import { writeLanguageCookie } from "@/app/lib/appearance";
import {
  type AppLanguage,
  type Bilingual,
  dirOf,
  LANGUAGE_QUERY,
  languageFromQuery,
  localeOf,
  setActiveLanguage,
  txIn,
} from "@/app/lib/i18n";

export interface I18n {
  lang: AppLanguage;
  dir: "rtl" | "ltr";
  isAr: boolean;
  isEn: boolean;
  // "ar-EG-u-nu-latn" or "en-US", for toLocale*/Intl.
  locale: string;
  /** t("حفظ", "Save") or t({ ar, en }). */
  t: (ar: string | Bilingual, en?: string) => string;
}

const make = (lang: AppLanguage): I18n => ({
  lang,
  dir: dirOf(lang),
  isAr: lang === "ar",
  isEn: lang === "en",
  locale: localeOf(lang),
  t: (ar, en) => txIn(lang, ar, en),
});

const I18nContext = createContext<I18n>(make("ar"));

const subscribe = (onChange: () => void) => useAppearanceStore.subscribe(onChange);
const readLanguage = () => useAppearanceStore.getState().language;

// The server renders in the cookie's language (the layout reads it); the
// browser keeps it in localStorage. useSyncExternalStore hydrates with the
// cookie's value and then moves to the stored one, so the two never clash.
export function I18nProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: AppLanguage;
  children: React.ReactNode;
}) {
  const lang = useSyncExternalStore(subscribe, readLanguage, () => initialLanguage);
  // Before the children render, so a plain tx() among them agrees.
  setActiveLanguage(lang);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = dirOf(lang);
    writeLanguageCookie(lang);
  }, [lang]);

  // Opened from the app with ?lang= → take it (this device only, no account
  // PUT: the app already saved it), then drop it from the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromApp = languageFromQuery(url.searchParams.get(LANGUAGE_QUERY));
    if (!fromApp) return;
    useAppearanceStore.getState().adoptLanguage(fromApp);
    url.searchParams.delete(LANGUAGE_QUERY);
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const value = useMemo(() => make(lang), [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The interface language and its t(). Re-renders when the toggle flips. */
export const useI18n = () => useContext(I18nContext);
