"use client";
import { toast } from "sonner";
import CustomButton from "@/components/CustomButton";
import Image from "next/image";
import { useState } from "react";
import Link from "next/link";
import { useGoogleLogin } from "@/app/hooks/useAuth";
import GoogleSignIn from "@/components/GoogleSignIn";
import { useLogInPhone } from "@/app/hooks/useLoginPhone";
import { useGuestLogin } from "@/app/hooks/useGuestLogin";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import PhoneField from "@/components/auth/PhoneField";
import { EMPTY_PHONE, phoneRequiredMessage, PhoneValue, phoneCountry, phoneForApi } from "@/app/lib/phone";
import { useCountries } from "@/app/hooks/useLookups";
import { useAuthStore } from "@/app/lib/auth.store";
import { authFieldErrors } from "@/app/lib/auth-field-errors";
import { useI18n } from "@/app/hooks/useI18n";

const SignIn = () => {
  const { t } = useI18n();
  const { mutate: logInPhone, isPending: isPhonePending } = useLogInPhone();
  const { mutate: startGuest, isPending: isGuestPending } = useGuestLogin();
  // Already a guest? They're here to upgrade, not to start another trial.
  const isGuest = useAuthKind() === "guest";

  const { mutate: googleLogin } = useGoogleLogin();
  const [phone, setPhone] = useState<PhoneValue>(EMPTY_PHONE);
  const [phoneError, setPhoneError] = useState<string>();
  const { data: countries } = useCountries();

  // Any country: "+" + dialCode + the number as typed. The server's own
  // message (details.PhoneNumber, naming the country) goes under the field.
  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const phoneNumber = phoneForApi(phone);
    if (!phoneNumber) {
      setPhoneError(phoneRequiredMessage());
      return;
    }
    // A new number goes on to «بياناتك», which hasn't asked for the invite
    // code yet on this path.
    useAuthStore.getState().setPhoneSignup({
      country: phoneCountry(phone, countries)?.value ?? null,
      inviterCodeAsked: false,
    });
    logInPhone(
      { phoneNumber },
      { onError: (error) => setPhoneError(authFieldErrors(error)?.PhoneNumber) },
    );
  };

  return (
    <main
      className="max-h-screen overflow-hidden flex bg-[var(--surface)]"
    >
      {/* Form */}
      <section className="w-full lg:w-[40%] h-[95vh] flex justify-center items-center p-4 sm:p-6 lg:p-8 order-2 lg:order-1">
        <div className="w-full h-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-sm px-6 sm:px-8 py-8">
          <h1 className="text-3xl font-bold text-start mb-6">{t("تسجيل الدخول", "Sign in")}</h1>

          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
            <GoogleSignIn
              text="continue_with"
              onSuccess={(idToken) => {
                googleLogin({ idToken });
              }}
              onError={() => {
                toast.error(t("تعذّر تسجيل الدخول بجوجل", "Couldn't sign in with Google"), {
                  description: t("اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مرة أخرى، أو سجّل برقم هاتفك.", "Allow pop-ups for this site and try again, or sign in with your phone number."),
                });
              }}
            />

            <div className="flex justify-center gap-2 text-sm sm:text-base font-medium">
              <span className="text-gray-600 dark:text-zinc-400">{t("ليس لديك حساب.", "Don't have an account?")}</span>
              <Link href="/sign-up" className="text-blue-600 dark:text-blue-400 hover:underline">
                {t("إنشاء حساب", "Sign up")}
              </Link>
            </div>

            <PhoneField
              value={phone}
              onChange={(next) => {
                setPhone(next);
                setPhoneError(undefined);
              }}
              error={phoneError}
            />

            <CustomButton
              title={t("تسجيل دخول", "Sign in")}
              type="submit"
              className="w-full font-semibold"
              disabled={isPhonePending}
            />

            {!isGuest && (
              <button
                type="button"
                onClick={() => startGuest("Student")}
                disabled={isGuestPending}
                className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
              >
                {t("جرّب التطبيق بدون حساب", "Try the app without an account")}
              </button>
            )}
          </form>
        </div>
      </section>

      {/* Illustration */}
      <section className="hidden lg:flex flex-1 justify-center mt-8 items-center order-1 lg:order-2">
        <div className="flex flex-col items-center w-full">
          <Image
            src="/متقن.svg"
            alt={t("متقن", "Motqin")}
            width={320}
            height={80}
            priority
            className="relative z-10 -mb-20"
          />

          <div className="relative w-full max-w-3xl h-[580px]">
            <Image
              src="/Research paper-rafiki.svg"
              alt={t("متقن", "Motqin")}
              fill
              priority
              className="object-contain"
            />
          </div>
        </div>
      </section>
    </main>
  );
};

export default SignIn;
