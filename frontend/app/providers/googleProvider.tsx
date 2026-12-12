"use client";

import { GoogleOAuthProvider } from "@react-oauth/google";
import { ReactNode } from "react";
import { useI18n } from "@/app/hooks/useI18n";

interface GoogleProviderProps {
  children: ReactNode;
}

export default function GoogleProvider({
  children,
}: GoogleProviderProps) {
  const { lang } = useI18n();
  // The SDK reads the script language only on mount.
  return (
    <GoogleOAuthProvider
      key={lang}
      clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!}
      locale={lang}
    >
      {children}
    </GoogleOAuthProvider>
  );
}
