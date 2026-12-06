"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authService } from "@/app/services/auth.services";
import { useAppearanceStore } from "@/app/lib/appearance.store";
import { isAppLanguage } from "@/app/lib/i18n";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { useAuth } from "@/app/(public)/context/auth.context";

// Keeps the account's language (PUT /users/me/language) in step with the
// toggle. The screen never waits for it:
// - a choice made here is sent as soon as there is a token (right away, or
//   after sign-in / the guest account), and again on the next app open if
//   the call failed;
// - with nothing unsent, the account's language (GET /users/me) wins, so a
//   new device opens in the language picked on another one.
export default function LanguageSync() {
  const authKind = useAuthKind();
  const { user } = useAuth();
  const language = useAppearanceStore((s) => s.language);
  const unsent = useAppearanceStore((s) => s.languageUnsent);
  const inFlight = useRef<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (authKind === "none" || !unsent || inFlight.current === language) return;
    inFlight.current = language;
    authService
      .setLanguage(language)
      .then(() => {
        useAppearanceStore.getState().markLanguageSent(language);
        // The cached profile would otherwise still hold the old language.
        queryClient.setQueryData<CurrentUserResponse>(["current-user"], (old) => (old ? { ...old, language } : old));
      })
      // Offline or refused: stays unsent and goes again on the next open.
      .catch(() => {})
      .finally(() => {
        if (inFlight.current === language) inFlight.current = null;
      });
  }, [authKind, unsent, language, queryClient]);

  const accountLanguage = user?.language;
  useEffect(() => {
    if (!isAppLanguage(accountLanguage)) return;
    const state = useAppearanceStore.getState();
    if (!state.languageUnsent && state.language !== accountLanguage) state.adoptLanguage(accountLanguage);
  }, [accountLanguage]);

  return null;
}
