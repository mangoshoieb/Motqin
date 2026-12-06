"use client";

import { ThemeProvider } from "next-themes";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import QueryProvider from "./queryProvider";
import GoogleProvider from "./googleProvider";
import AuthProvider from "./authProvider";
import ErrorCodesLoader from "./ErrorCodesLoader";
import AppearanceSync from "./AppearanceSync";
import LanguageSync from "./LanguageSync";
import { I18nProvider, useI18n } from "./I18nProvider";
import type { AppLanguage } from "@/app/lib/i18n";

// base-ui's menus, selects and sliders read the direction from here.
function Direction({ children }: { children: React.ReactNode }) {
  const { dir } = useI18n();
  return <DirectionProvider direction={dir}>{children}</DirectionProvider>;
}

export function Providers({
  initialLanguage,
  children,
}: {
  initialLanguage: AppLanguage;
  children: React.ReactNode;
}) {
  return (
    // enableSystem: the theme menus offer "match the system".
    // disableTransitionOnChange: without it every element with a
    // transition-colors class fades at its own speed, so switching the theme
    // ripples across the page instead of flipping at once.
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <I18nProvider initialLanguage={initialLanguage}>
        <Direction>
          <AppearanceSync />
          <QueryProvider>
            <ErrorCodesLoader />
            <GoogleProvider>
              <AuthProvider>
                <LanguageSync />
                {children}
              </AuthProvider>
            </GoogleProvider>
          </QueryProvider>
        </Direction>
      </I18nProvider>
    </ThemeProvider>
  );
}
