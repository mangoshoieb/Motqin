"use client";

import CustomButton from "@/components/CustomButton";
import Footer from "@/components/Footer";
import BentoGrid from "@/components/Home/BentoGrid";
import MagicSection from "@/components/Home/MagicSection";
import QuoteSection from "@/components/Home/QuoteSection";
import TeacherHome from "@/components/Home/Teacher/TeacherHome";
import { hasAnyRole } from "@/app/lib/payments";
import { PlanReminder } from "@/components/Payments/PlanReminder";
import Image from "next/image";
import { useEffect } from "react";
import { useAuth } from "./context/auth.context";
import { authStorage } from "@/app/lib/auth-storage";
import { useAuthGate } from "@/app/lib/auth-gate.store";
import { useI18n } from "@/app/hooks/useI18n";

// Once per visit, so coming back to the home page doesn't re-nag.
const WELCOME_SHOWN_KEY = "motqin:welcomeShown";

export default function Home() {
  const { t } = useI18n();
  const { isAuthenticated, isGuest, user } = useAuth();
  // Teachers get their own home: groups, students, plan usage. Only the
  // "Teacher" role — admins and support keep the student home.
  const isTeacherHome = isAuthenticated && !isGuest && hasAnyRole(user, ["Teacher"]);
  const openGate = useAuthGate((s) => s.open);

  // First landing with no session at all: sign in, sign up, or try as a
  // guest. Reads the token directly — the auth context still says "nobody"
  // during the first render even for signed-in users.
  useEffect(() => {
    if (authStorage.getAccessToken() || sessionStorage.getItem(WELCOME_SHOWN_KEY)) return;
    sessionStorage.setItem(WELCOME_SHOWN_KEY, "1");
    openGate({ kind: "welcome" });
  }, [openGate]);

  if (isTeacherHome) {
    return (
      <main className="home-ambient-bg min-h-screen w-full font-sans">
        <TeacherHome />
        <Footer />
      </main>
    );
  }

  return (
    <main className="home-ambient-bg min-h-screen w-full sm:items-start font-sans">
      {isAuthenticated ? (
        <>
          <div className="px-4 pt-6 empty:hidden">
            <PlanReminder className="mx-auto max-w-5xl" />
          </div>
          <QuoteSection />
        </>
      ) : (
        <div className="relative w-full hero overflow-hidden min-h-screen">
          <div
            className="absolute inset-0 bg-no-repeat bg-right bg-cover opacity-60 pointer-events-none"
            style={{ backgroundImage: "url('/hero-bg.svg')" }}
          />
          <div className="relative max-w-7xl mx-auto flex flex-col gap-15 items-end rtl:items-start text-right my-20 px-6 md:px-12">
            <Image
              src="/متقن.svg"
              alt="Motqin Logo"
              width={400}
              height={50}
              priority
            />
            <h1 className="text-4xl font-bold text-blue-900 dark:text-blue-200">{t("أتقن تركيزك. أتقن مستقبلك.", "Master your focus. Master your future.")}</h1>
            <div className="flex flex-wrap gap-4 sm:gap-15 justify-end rtl:justify-start">
              <CustomButton
              title={t("دليل", "Daleel")}
              className="min-w-[10vw] text-xl sm:text-2xl"
              variant="outline"
              />
              <CustomButton
              title={t("أبدأ الان", "Start now")}
              className="min-w-[10vw] text-xl sm:text-2xl"
              variant="primary"
              onClick={() => openGate({ kind: "welcome" })}
              />
            </div>
          </div>
        </div>
      )}
      <MagicSection />
      {/* <BentoGrid /> */}
      <Footer />
    </main>
  );
}
