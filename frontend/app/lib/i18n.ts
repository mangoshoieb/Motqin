// The interface language, for code that runs outside React (lib helpers,
// toasts in event handlers, constants read through getters). Components use
// useI18n() instead: it subscribes, so they re-render when the toggle flips.
// No React or zustand here: the server layout imports this file.

export type AppLanguage = "ar" | "en";

// A text in both languages, for lists kept in constants.
export type Bilingual = { ar: string; en: string };

export const LANGUAGE_COOKIE = "motqin-lang";

export const isAppLanguage = (value: unknown): value is AppLanguage => value === "ar" || value === "en";

// The app opens web pages with ?lang=ar|en so they match its language.
export const LANGUAGE_QUERY = "lang";

/** The language a ?lang= value asks for, or null when it isn't one. */
export const languageFromQuery = (value: string | null | undefined): AppLanguage | null => {
  const lang = value?.trim().toLowerCase();
  return isAppLanguage(lang) ? lang : null;
};

export const dirOf = (lang: AppLanguage) => (lang === "ar" ? "rtl" : "ltr");

// Dates and numbers: Arabic month and day names with Western digits (what the
// app showed before), or plain English.
export const localeOf = (lang: AppLanguage) => (lang === "ar" ? "ar-EG-u-nu-latn" : "en-US");

// Set by I18nProvider on every render, before its children render, so a
// plain tx() inside a component reads the same language as useI18n().
let active: AppLanguage = "ar";

export const setActiveLanguage = (lang: AppLanguage) => {
  active = lang;
};

export const getLanguage = (): AppLanguage => active;
export const isEnglish = () => active === "en";
export const appLocale = () => localeOf(active);

/** The text in the current language: tx("حفظ", "Save") or tx({ ar, en }). */
export function tx(ar: string | Bilingual, en?: string): string {
  if (typeof ar === "object") return active === "en" ? ar.en : ar.ar;
  return active === "en" ? (en ?? ar) : ar;
}

// --- Dates and numbers -------------------------------------------------------
// The formatters used to be built once with an Arabic locale ("ar-EG" for
// Arabic digits, "ar-EG-u-nu-latn" for Western ones). These keep that Arabic
// locale and switch to English when the toggle says so, building each
// Intl formatter once per locale.

/** The Arabic locale given, or English. */
export const localeFor = (arLocale = "ar-EG-u-nu-latn") => (active === "en" ? "en-US" : arLocale);

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const numberFormatters = new Map<string, Intl.NumberFormat>();

const dateFormatterFor = (locale: string, options: Intl.DateTimeFormatOptions) => {
  const key = locale + JSON.stringify(options);
  let formatter = dateFormatters.get(key);
  if (!formatter) dateFormatters.set(key, (formatter = new Intl.DateTimeFormat(locale, options)));
  return formatter;
};

const numberFormatterFor = (locale: string, options: Intl.NumberFormatOptions) => {
  const key = locale + JSON.stringify(options);
  let formatter = numberFormatters.get(key);
  if (!formatter) numberFormatters.set(key, (formatter = new Intl.NumberFormat(locale, options)));
  return formatter;
};

/** Like new Intl.DateTimeFormat(arLocale, options), in the current language. */
export const dateFormat = (arLocale: string, options: Intl.DateTimeFormatOptions = {}) => ({
  format: (date?: Date | number) => dateFormatterFor(localeFor(arLocale), options).format(date),
  formatToParts: (date?: Date | number) => dateFormatterFor(localeFor(arLocale), options).formatToParts(date),
  formatRange: (start: Date | number, end: Date | number) =>
    dateFormatterFor(localeFor(arLocale), options).formatRange(start, end),
});

/** Like new Intl.NumberFormat(arLocale, options), in the current language. */
export const numberFormat = (arLocale: string, options: Intl.NumberFormatOptions = {}) => ({
  format: (value: number | bigint) => numberFormatterFor(localeFor(arLocale), options).format(value),
});

/** Same as tx, for an explicit language. */
export function txIn(lang: AppLanguage, ar: string | Bilingual, en?: string): string {
  if (typeof ar === "object") return lang === "en" ? ar.en : ar.ar;
  return lang === "en" ? (en ?? ar) : ar;
}
