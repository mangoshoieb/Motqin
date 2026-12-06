"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { toast } from "sonner";
import CustomButton from "@/components/CustomButton";
import CustomInput from "@/components/CustomInput";
import PhoneField from "@/components/auth/PhoneField";
import InviterCodeField from "@/components/auth/InviterCodeField";
import CodeDebugBox from "@/components/auth/CodeDebugBox";
import CodeSentText from "@/components/auth/CodeSentText";
import { useSecondsUntil } from "@/app/hooks/useSecondsUntil";
import { codeSentToast } from "@/app/lib/sms-status";
import { codeResultOf } from "@/app/types/auth.types";
import SignupDetailsForm, { SignupDetailsResult } from "@/components/auth/SignupDetailsForm";
import { GoogleProfile, useAuthStore } from "@/app/lib/auth.store";
import {
  useGooglePhoneRequest,
  useGooglePhoneVerify,
  useGoogleProfileSubmit,
} from "@/app/hooks/useGooglePhone";
import { isGoogleTokenInvalid, otpErrorMessage, otpRetryAfterSeconds } from "@/app/lib/otp-errors";
import { AuthFieldErrors, authFieldErrors } from "@/app/lib/auth-field-errors";
import { EMPTY_PHONE, phoneRequiredMessage, PhoneValue, phoneForApi } from "@/app/lib/phone";
import { useI18n } from "@/app/hooks/useI18n";

type Step = "profile" | "phone" | "code";

const toFormValues = (profile: GoogleProfile | null): SignupDetailsResult | null => {
  if (!profile) return null;
  const { fullName, ...fields } = profile;
  return { name: fullName, fields };
};

// Google sign-up after the first POST /auth/google:
// · needsProfile (a new user): «بياناتك» first; the second call answers a
//   token (done, no phone) or needsPhone (a Secondary student, a teacher or
//   a parent).
// · needsPhone: confirm a phone by an SMS code (the number, then the code).
// The Google ID token rides along on every call, and the form values go
// again with google/phone-verify, which makes the account.
const GooglePhone = () => {
  const { t } = useI18n();
  const idToken = useAuthStore((state) => state.googleIdToken);
  const needsProfile = useAuthStore((state) => state.googleNeedsProfile);
  const googleFullName = useAuthStore((state) => state.googleFullName);
  const googleProfile = useAuthStore((state) => state.googleProfile);
  const storedPhone = useAuthStore((state) => state.phoneNumber);
  const phoneDisplay = useAuthStore((state) => state.phoneDisplay);
  const resendAt = useAuthStore((state) => state.resendAt);
  const resendsRemaining = useAuthStore((state) => state.resendsRemaining);
  const setResendInfo = useAuthStore((state) => state.setResendInfo);
  const setGoogleIdToken = useAuthStore((state) => state.setGoogleIdToken);
  const setGoogleProfile = useAuthStore((state) => state.setGoogleProfile);

  const submitProfile = useGoogleProfileSubmit();
  const requestCode = useGooglePhoneRequest();
  const verifyCode = useGooglePhoneVerify();

  const [step, setStep] = useState<Step>(() => (needsProfile ? "profile" : "phone"));
  const [phone, setPhone] = useState<PhoneValue>(EMPTY_PHONE);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [profileErrors, setProfileErrors] = useState<AuthFieldErrors | null>(null);
  const [inviterError, setInviterError] = useState<string>();
  // The Google token lasts about an hour; once rejected, start over.
  const [expired, setExpired] = useState(false);

  // Counts down from resendCooldownSeconds of the last answer (120 after an
  // SMS, 0 when none went out) or a 429's retryAfterSeconds.
  const cooldown = useSecondsUntil(resendAt);

  const formValues = useMemo(() => toFormValues(googleProfile), [googleProfile]);

  // Returns true when the error was the expired Google token.
  const tokenExpired = (err: unknown) => {
    if (!isGoogleTokenInvalid(err)) return false;
    setGoogleIdToken("");
    setExpired(true);
    return true;
  };

  const fail = (err: unknown) => {
    if (tokenExpired(err)) return;
    const retryAfter = otpRetryAfterSeconds(err);
    if (retryAfter) setResendInfo(retryAfter, resendsRemaining);
    setError(authFieldErrors(err)?.PhoneNumber ?? otpErrorMessage(err));
  };

  // «التالي»: the second auth/google call, with the form.
  const onProfile = async ({ name, fields }: SignupDetailsResult) => {
    const profile: GoogleProfile = { fullName: name, ...fields };
    setProfileErrors(null);
    try {
      const data = await submitProfile.mutateAsync({ idToken, ...profile });
      if (data.needsPhone) {
        setGoogleProfile(profile);
        setError(null);
        // Back here from a form error on the code step: the code is kept.
        setStep(code && storedPhone ? "code" : "phone");
      }
      // A token: useGoogleProfileSubmit signs in.
    } catch (err) {
      if (tokenExpired(err)) return;
      const fieldErrors = authFieldErrors(err);
      if (fieldErrors) setProfileErrors(fieldErrors);
      else toast.error(t("تعذر إكمال التسجيل", "Couldn't finish signing up"), { description: otpErrorMessage(err) });
    }
  };

  const sendCode = async (phoneNumber: string) => {
    setError(null);
    try {
      const data = await requestCode.mutateAsync({ idToken, phoneNumber });
      toast.success(codeSentToast(codeResultOf(data), step === "code"));
      setStep("code");
    } catch (err) {
      fail(err);
    }
  };

  const submitPhone = () => {
    // "+" + code + the number as typed; the server checks it.
    const normalized = phoneForApi(phone);
    if (!normalized) {
      setError(phoneRequiredMessage());
      return;
    }
    void sendCode(normalized);
  };

  const submitCode = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError(t("رمز التحقق 6 أرقام.", "The verification code is 6 digits."));
      return;
    }
    setError(null);
    setInviterError(undefined);
    try {
      await verifyCode.mutateAsync({ idToken, phoneNumber: storedPhone, code, ...(googleProfile ?? {}) });
    } catch (err) {
      if (tokenExpired(err)) return;
      // A form field or the invite code was refused; the code wasn't used up.
      const fieldErrors = authFieldErrors(err);
      if (fieldErrors) {
        const { InviterCode, ...rest } = fieldErrors;
        if (InviterCode) setInviterError(InviterCode);
        if (Object.keys(rest).length) {
          setProfileErrors(rest);
          setStep("profile");
        }
        return;
      }
      fail(err);
    }
  };

  const restart = !idToken || expired;
  const title = step === "profile" ? t("بياناتك", "Your details") : t("تأكيد رقم الهاتف", "Confirm your phone number");

  return (
    <main className="min-h-screen flex bg-[var(--surface)]">
      <section className="w-full lg:w-[45%] flex justify-center items-center p-4 sm:p-6 lg:p-8 order-2 lg:order-1">
        <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl shadow-sm px-6 sm:px-8 py-8">
          <div className="mb-4 flex items-center gap-2">
            <FcGoogle size={28} />
            <h1 className="text-3xl font-bold text-start">{title}</h1>
          </div>
          {!restart && needsProfile && (
            <p className="mb-4 text-xs font-semibold text-blue-600 dark:text-blue-400">
              {step === "profile" ? t("الخطوة 1: أكمل بياناتك", "Step 1: complete your details") : t("الخطوة 2: أكّد رقم هاتفك", "Step 2: confirm your phone number")}
            </p>
          )}

          {restart ? (
            <div className="flex flex-col gap-5">
              <p className="text-gray-500 text-sm sm:text-base leading-7">
                {expired
                  ? t("انتهت جلسة تسجيل الدخول بجوجل. ابدأ من جديد من زر جوجل.", "The Google sign-in session ended. Start again from the Google button.")
                  : t("ابدأ تسجيل الدخول بجوجل أولًا، ثم أكمل بياناتك هنا.", "Start signing in with Google first, then complete your details here.")}
              </p>
              <Link
                href="/sign-in"
                className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 dark:bg-blue-700 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800"
              >
                <ArrowRight className="size-5" />
                {t("العودة إلى تسجيل الدخول", "Back to sign-in")}
              </Link>
            </div>
          ) : step === "profile" ? (
            <div className="flex flex-col gap-4">
              <p className="text-gray-500 text-sm sm:text-base leading-7">
                {t("أهلًا بك في متقن! أخبرنا عنك قليلًا لنجهّز حسابك.", "Welcome to Motqin! Tell us a little about yourself so we can set up your account.")}
              </p>
              <SignupDetailsForm
                initialName={googleFullName}
                initial={formValues}
                submitLabel={submitProfile.isPending ? t("جارٍ الحفظ...", "Saving...") : t("التالي", "Next")}
                submitting={submitProfile.isPending}
                serverErrors={profileErrors}
                phoneStepHint
                onSubmit={(result) => void onProfile(result)}
              />
            </div>
          ) : step === "phone" ? (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                submitPhone();
              }}
              className="flex flex-col gap-5"
            >
              <p className="text-gray-500 text-sm sm:text-base leading-7">
                {t(
                  "آخر خطوة لإنشاء حسابك: أدخل رقم هاتفك، وسنرسل إليه رمز تحقق في رسالة نصية. يحتاجه المعلم أو ولي الأمر ليجدك ويتابعك.",
                  "Last step to create your account: enter your phone number and we'll text it a verification code. A teacher or parent needs it to find and follow you.",
                )}
              </p>
              <PhoneField
                value={phone}
                autoFocus
                onChange={(next) => {
                  setPhone(next);
                  setError(null);
                }}
                error={error ?? undefined}
              />
              <CustomButton
                title={requestCode.isPending ? t("جارٍ الإرسال...", "Sending...") : t("إرسال الرمز", "Send the code")}
                type="submit"
                className="w-full font-semibold"
                disabled={requestCode.isPending || cooldown > 0}
              />
              {cooldown > 0 && (
                <p className="text-center text-sm text-gray-500">{t(`يمكنك طلب رمز بعد ${cooldown} ثانية`, `You can ask for a code in ${cooldown}s`)}</p>
              )}
              {needsProfile && (
                <button
                  type="button"
                  onClick={() => setStep("profile")}
                  className="text-sm font-semibold text-gray-700 dark:text-zinc-300 transition-colors hover:text-blue-600 dark:hover:text-blue-300"
                >
                  {t("تعديل بياناتك", "Edit your details")}
                </button>
              )}
            </form>
          ) : (
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submitCode();
              }}
              className="flex flex-col gap-5"
            >
              <p className="text-gray-500 text-sm sm:text-base leading-7">
                <CodeSentText to={phoneDisplay || storedPhone} />
              </p>
              <CustomInput
                label={t("رمز التحقق", "Verification code")}
                placeholder="123456"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                  setError(null);
                }}
                error={error ?? undefined}
              />
              <CodeDebugBox />
              {inviterError && (
                <InviterCodeField error={inviterError} onChange={() => setInviterError(undefined)} />
              )}
              <CustomButton
                title={verifyCode.isPending ? t("جارٍ التحقق...", "Checking...") : t("تأكيد", "Confirm")}
                type="submit"
                className="w-full font-semibold"
                disabled={verifyCode.isPending}
              />
              <button
                type="button"
                onClick={() => void sendCode(storedPhone)}
                disabled={requestCode.isPending || cooldown > 0 || resendsRemaining <= 0}
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline transition-colors"
              >
                {resendsRemaining <= 0
                  ? t("تم استنفاد عدد المحاولات، حاول لاحقًا", "No attempts left, try again later")
                  : cooldown > 0
                    ? t(`إعادة الإرسال بعد ${cooldown} ثانية`, `Resend in ${cooldown}s`)
                    : t("إعادة إرسال الرمز", "Resend the code")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError(null);
                }}
                className="text-sm font-semibold text-gray-700 dark:text-zinc-300 transition-colors hover:text-blue-600 dark:hover:text-blue-300"
              >
                {t("تغيير رقم الهاتف", "Change the phone number")}
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="hidden lg:flex flex-1 justify-center items-center order-1 lg:order-2">
        <div className="flex flex-col items-center w-full">
          <Image src="/متقن.svg" alt={t("متقن", "Motqin")} width={320} height={80} priority className="relative z-10 -mb-20" />
          <div className="relative w-full max-w-3xl h-[580px]">
            <Image src="/Research paper-rafiki.svg" alt={t("متقن", "Motqin")} fill priority className="object-contain" />
          </div>
        </div>
      </section>
    </main>
  );
};

export default GooglePhone;
