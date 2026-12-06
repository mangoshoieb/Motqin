import { create } from "zustand";
import { persist } from "zustand/middleware";
import { APPEARANCE_STORAGE_KEY, AppLanguage, TextSize } from "./appearance";

// How the app looks on this device, beyond the light/dark theme (that one is
// next-themes' job): the text size and the interface language.
//
// The language is also saved on the account (PUT /users/me/language) so the
// texts the server writes itself (the SMS code, default plan titles, the
// Excel export) follow it. languageUnsent marks a choice the server hasn't
// had yet — picked before sign-in, or while offline — so LanguageSync sends
// it instead of taking the account's language.

interface AppearanceState {
  textSize: TextSize;
  language: AppLanguage;
  languageUnsent: boolean;
  setTextSize: (textSize: TextSize) => void;
  // A choice made on this device: switches at once, then LanguageSync sends it.
  setLanguage: (language: AppLanguage) => void;
  // The account's language, read from GET /users/me.
  adoptLanguage: (language: AppLanguage) => void;
  markLanguageSent: (language: AppLanguage) => void;
}

export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set, get) => ({
      textSize: "md",
      language: "ar",
      languageUnsent: false,
      setTextSize: (textSize) => set({ textSize }),
      setLanguage: (language) => set({ language, languageUnsent: true }),
      adoptLanguage: (language) => set({ language, languageUnsent: false }),
      markLanguageSent: (language) => {
        // A newer pick while the request was out stays unsent.
        if (get().language === language) set({ languageUnsent: false });
      },
    }),
    { name: APPEARANCE_STORAGE_KEY },
  ),
);
