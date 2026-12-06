// Appearance options shared by the settings page, the store and the root
// layout's boot script. No React or zustand here: the server layout imports
// this file.

import { type AppLanguage, type Bilingual, LANGUAGE_COOKIE } from "./i18n";

export type { AppLanguage } from "./i18n";
export type TextSize = "sm" | "md" | "lg" | "xl";

// The percent is the root font size; Tailwind sizes are in rem, so the whole
// interface (text, spacing, icons sized in rem) scales with it.
export const TEXT_SIZES: { value: TextSize; label: Bilingual; percent: number }[] = [
  { value: "sm", label: { ar: "صغير", en: "Small" }, percent: 87.5 },
  { value: "md", label: { ar: "افتراضي", en: "Default" }, percent: 100 },
  { value: "lg", label: { ar: "كبير", en: "Large" }, percent: 112.5 },
  { value: "xl", label: { ar: "كبير جدًا", en: "Extra large" }, percent: 125 },
];

// Each language under its own name, so it can be found whatever the
// interface is in.
export const LANGUAGES: { value: AppLanguage; label: string; short: string }[] = [
  { value: "ar", label: "العربية", short: "AR" }, // i18n-ok: its own name
  { value: "en", label: "English", short: "EN" },
];

// The boot script below reads this key before first paint, so keep it and
// the persisted shape ({ state: { textSize, language } }) in step with the
// store.
export const APPEARANCE_STORAGE_KEY = "motqin-appearance";

// The server layout reads the cookie to render <html lang dir> and the first
// texts in the right language; a year, like the saved theme.
export const writeLanguageCookie = (language: AppLanguage) => {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
};

// Runs in <head> before React hydrates, so a saved text size or language
// doesn't flash in at the default first. Plain ES5, no imports.
export const appearanceBootScript = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  APPEARANCE_STORAGE_KEY,
)})||"{}").state||{};var h=document.documentElement;if(s.textSize)h.dataset.textSize=s.textSize;if(s.language==="ar"||s.language==="en"){h.lang=s.language;h.dir=s.language==="ar"?"rtl":"ltr";}}catch(e){}})();`;
