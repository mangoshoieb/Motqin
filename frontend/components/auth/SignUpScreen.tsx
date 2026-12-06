"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import CustomButton from "@/components/CustomButton";
import GoogleSignIn from "@/components/GoogleSignIn";
import PhoneField from "@/components/auth/PhoneField";
import InviterCodeField from "@/components/auth/InviterCodeField";
import { useGoogleLogin } from "@/app/hooks/useAuth";
import { useLogInPhone } from "@/app/hooks/useLoginPhone";
import { useGuestLogin } from "@/app/hooks/useGuestLogin";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { EMPTY_PHONE, phoneRequiredMessage, PhoneValue, phoneCountry, phoneForApi } from "@/app/lib/phone";
import { useCountries } from "@/app/hooks/useLookups";
import { useAuthStore } from "@/app/lib/auth.store";
import { AuthFieldErrors, authFieldErrors } from "@/app/lib/auth-field-errors";
import { getInviterCode } from "@/app/lib/invite-code";
import { AccountType, setAccountType } from "@/app/lib/account-type";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

const without = (errors: AuthFieldErrors, key: string) => {
  const next = { ...errors };
  delete next[key];
  return next;
};

// The three sign-up pages and how each links to the others.
export const SIGN_UP_PAGES: Record<AccountType, { href: string; title: string; linkLabel: string }> = {
  Student: { href: "/sign-up", get title() { return tx("إنشاء حساب", "Sign up"); }, get linkLabel() { return tx("إنشاء حساب متعلم", "Sign up as a learner"); } },
  Teacher: { href: "/sign-up/teacher", get title() { return tx("إنشاء حساب معلم", "Teacher sign-up"); }, get linkLabel() { return tx("للمدرسين", "For teachers"); } },
  Mentor: { href: "/sign-up/parent", get title() { return tx("إنشاء حساب ولي أمر", "Parent sign-up"); }, get linkLabel() { return tx("لأولياء الأمور والمشرفين", "For parents and mentors"); } },
};

const INTROS: Partial<Record<AccountType, string>> = {
  get Teacher() { return tx("تابع متعلميك وجداولهم وأداءهم في مكان واحد.", "Follow your learners, their tables and their performance in one place."); },
  get Mentor() { return tx("تابع أبناءك أو من تشرف عليهم، واطمئن على تقدّمهم.", "Follow your children or the people you mentor, and keep an eye on their progress."); },
};

/**
 * One sign-up screen for the three kinds of account. The page's type is
 * kept in sessionStorage (accountType) so the steps after it — the code,
 * «بياناتك», the Google steps — create that kind of account; landing on
 * /sign-up resets it to a student.
 */
export default function SignUpScreen({ accountType }: { accountType: AccountType }) {
  const { t } = useI18n();
  const { mutate: requestCode, isPending: isPhonePending } = useLogInPhone({ signUp: true });
  const { mutate: startGuest, isPending: isGuestPending } = useGuestLogin();
  // Already a guest? They're here to upgrade, not to start another trial.
  const isGuest = useAuthKind() === "guest";

  const { mutate: googleLogin } = useGoogleLogin();
  const [phone, setPhone] = useState<PhoneValue>(EMPTY_PHONE);
  const [errors, setErrors] = useState<AuthFieldErrors>({});
  const { data: countries } = useCountries();

  useEffect(() => {
    setAccountType(accountType);
  }, [accountType]);

  const page = SIGN_UP_PAGES[accountType];
  const isStudent = accountType === "Student";
  const otherPages = (Object.keys(SIGN_UP_PAGES) as AccountType[]).filter((type) => type !== accountType);

  // The same call as sign-in, plus the invite code: the server checks it
  // for a new number before sending the code.
  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const phoneNumber = phoneForApi(phone);
    if (!phoneNumber) {
      setErrors({ PhoneNumber: phoneRequiredMessage() });
      return;
    }
    // «بياناتك» then shows this country locked and doesn't ask for the
    // invite code again.
    useAuthStore.getState().setPhoneSignup({
      country: phoneCountry(phone, countries)?.value ?? null,
      inviterCodeAsked: true,
    });
    // Before the call, in case the page was opened in two tabs.
    setAccountType(accountType);
    const inviterCode = getInviterCode();
    requestCode(
      { phoneNumber, ...(inviterCode ? { inviterCode } : {}) },
      { onError: (error) => setErrors(authFieldErrors(error) ?? {}) },
    );
  };

  return (
    <main className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-[var(--surface)]">
      {/* Form */}
      <section className="w-full lg:w-[40%] flex justify-center items-center p-4 sm:p-6 lg:p-8 order-2 lg:order-1">
        <div className="w-full max-w-md max-h-full overflow-y-auto bg-white dark:bg-zinc-900 rounded-3xl shadow-sm px-6 sm:px-8 py-8">
          <h1 className="text-3xl font-bold text-start">{page.title}</h1>
          {INTROS[accountType] && (
            <p className="mt-2 text-sm leading-6 text-gray-500 dark:text-zinc-400">{INTROS[accountType]}</p>
          )}

          <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
            <GoogleSignIn
              text="signup_with"
              onSuccess={(idToken) => {
                setAccountType(accountType);
                googleLogin({ idToken });
              }}
              onError={() => {
                toast.error(t("تعذّر تسجيل الدخول بجوجل", "Couldn't sign in with Google"), {
                  description: t("اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى، أو سجّل برقم هاتفك.", "Allow pop-ups for this site and try again, or sign up with your phone number."),
                });
              }}
            />

            <div className="flex justify-center gap-2 text-sm sm:text-base font-medium">
              <span className="text-gray-600 dark:text-zinc-400">{t("لديك حساب بالفعل؟", "Already have an account?")}</span>
              <Link href="/sign-in" className="text-blue-600 dark:text-blue-400 hover:underline">
                {t("تسجيل الدخول", "Sign in")}
              </Link>
            </div>

            {/* The no-account trial is for students only. */}
            {isStudent && !isGuest && (
              <button
                type="button"
                onClick={() => startGuest("Student")}
                disabled={isGuestPending}
                className="-mt-3 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
              >
                {t("جرّب التطبيق بدون حساب", "Try the app without an account")}
              </button>
            )}

            <PhoneField
              value={phone}
              onChange={(next) => {
                setPhone(next);
                setErrors((prev) => without(prev, "PhoneNumber"));
              }}
              error={errors.PhoneNumber}
            />

            <InviterCodeField
              error={errors.InviterCode}
              onChange={() => setErrors((prev) => without(prev, "InviterCode"))}
            />

            <CustomButton
              title={t("إنشاء الحساب", "Create the account")}
              type="submit"
              className="w-full font-semibold"
              disabled={isPhonePending}
            />


            <div className="flex flex-col items-center gap-2 border-t border-gray-100 pt-5 dark:border-zinc-800">
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
                {otherPages.map((type) => (
                  <Link
                    key={type}
                    href={SIGN_UP_PAGES[type].href}
                    className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {SIGN_UP_PAGES[type].linkLabel}
                  </Link>
                ))}
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Illustration */}
      <section className="hidden lg:flex flex-1 justify-center mt-8 items-center order-1 lg:order-2">
        <div className="flex flex-col items-center w-full">
          <Image src="/متقن.svg" alt="متقن" width={320} height={80} priority className="relative z-10 -mb-20" />
          <div className="relative w-full max-w-3xl h-[580px]">
            <Image src="/Research paper-rafiki.svg" alt="متقن" fill priority className="object-contain" />
          </div>
        </div>
      </section>
    </main>
  );
}
