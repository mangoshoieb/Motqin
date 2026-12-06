"use client";

import CustomButton from "@/components/CustomButton";
import CustomInput from "@/components/CustomInput";
import { ArrowRight} from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { verifyPhoneSchema } from "@/app/lib/validators/auth";
import { useVerifyPhone } from "@/app/hooks/useVerifyPhone";
import { useResendOtp } from "@/app/hooks/useResendOtp";
import z from "zod";
import { useAuthStore } from "@/app/lib/auth.store";
import CodeDebugBox from "@/components/auth/CodeDebugBox";
import CodeSentText from "@/components/auth/CodeSentText";
import { useSecondsUntil } from "@/app/hooks/useSecondsUntil";
import { useI18n } from "@/app/hooks/useI18n";

type VerifyPhoneForm = z.infer<typeof verifyPhoneSchema>;

const VerifyPhone = () => {
  const { t } = useI18n();
  const { mutate: verifyPhone, isPending } = useVerifyPhone();
  const { mutate: resendOtp, isPending: isResending } = useResendOtp();
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyPhoneForm>({
    resolver: zodResolver(verifyPhoneSchema),
  });


    const phoneNumber = useAuthStore(
      state => state.phoneNumber
  );
  // The same number in +E.164 form (sms.to), to show.
  const phoneDisplay = useAuthStore((state) => state.phoneDisplay);
  const resendAt = useAuthStore((state) => state.resendAt);
  const resendsRemaining = useAuthStore(
    state => state.resendsRemaining
  );

  // Counts down from resendCooldownSeconds of the last answer (120 after an
  // SMS, 0 when none went out) or a 429's retryAfterSeconds.
  const cooldown = useSecondsUntil(resendAt);

  const onSubmit = (data: VerifyPhoneForm) => {
    if (!phoneNumber) return;
    verifyPhone({
      phoneNumber,
      code: data.code,
    });
  };

  const handleResend = () => {
    if (!phoneNumber || cooldown > 0 || resendsRemaining <= 0) return;

    resendOtp({ phoneNumber });
  };

  const resendLabel =
    resendsRemaining <= 0
      ? t("تم استنفاد عدد المحاولات، حاول لاحقًا", "No attempts left, try again later")
      : cooldown > 0
      ? t(`إعادة الإرسال بعد ${cooldown} ثانية`, `Resend in ${cooldown}s`)
      : isResending
      ? t("جارٍ الإرسال...", "Sending...")
      : t("إعادة إرسال الرمز", "Resend the code");
  return (
    <main className="min-h-screen flex bg-[var(--surface)]">
      {/* Form */}
      <section className="w-full lg:w-[40%] flex justify-center items-center p-4 sm:p-6 lg:p-8 order-2 lg:order-1">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-sm px-6 sm:px-8 py-8">
          <h1 className="text-3xl font-bold text-start mb-4">
            {t("تأكيد رقم الهاتف", "Confirm your phone number")}
          </h1>
  
          <p className="text-gray-500 text-sm sm:text-base leading-7 mb-6">
            <CodeSentText to={phoneDisplay || phoneNumber} />
          </p>
  
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-5"
          >
            <CustomInput
              label={t("رمز التحقق", "Verification code")}
              placeholder="123456"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              error={errors.code?.message}
              {...register("code")}
            />
            <CodeDebugBox />
  
            <CustomButton
              title={t("تأكيد", "Confirm")}
              type="submit"
              variant="facebook"
              className="w-full font-semibold"
              disabled={isPending}
            />

            <button
              type="button"
              onClick={handleResend}
              disabled={
                isResending ||
                cooldown > 0 ||
                resendsRemaining <= 0 ||
                !phoneNumber
              }
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline transition-colors"
            >
              {resendLabel}
            </button>

            <button
              type="button"
              onClick={() => router.replace("/sign-in")}
              className="flex items-center justify-center gap-2 text-gray-700 dark:text-zinc-300 font-semibold hover:text-blue-600 dark:hover:text-blue-300 transition-colors cursor-pointer"
            >
              <ArrowRight className="size-5" />
              <span>{t("العودة إلى تسجيل الدخول", "Back to sign-in")}</span>
            </button>
          </form>
        </div>
      </section>
  
      {/* Illustration */}
      <section className="hidden lg:flex flex-1 justify-center items-center order-1 lg:order-2">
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

export default VerifyPhone;
