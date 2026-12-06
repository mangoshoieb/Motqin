"use client";

import { useAuthStore } from "@/app/lib/auth.store";
import { smsNotSent, smsNotSentReason } from "@/app/lib/sms-status";
import { useI18n } from "@/app/hooks/useI18n";

// The line above the code box on the verify page, the Google phone step and
// change phone. It only says an SMS went out when the server says it did.
export default function CodeSentText({ to }: { to: string }) {
  const { t } = useI18n();
  const sms = useAuthStore((state) => state.sms);
  const number = to ? (
    <span dir="ltr" className="font-semibold text-gray-700 dark:text-zinc-300">
      {to}
    </span>
  ) : (
    t("رقم هاتفك", "your phone")
  );

  if (sms && smsNotSent(sms)) {
    return (
      <>
        {t("لم تصل رسالة نصية إلى", "No SMS reached")} {number}. {smsNotSentReason(sms)}
      </>
    );
  }
  return (
    <>
      {t("أرسلنا رمز التحقق في رسالة نصية إلى", "We sent the verification code by SMS to")} {number}.{" "}
      {t("أدخل الرمز المكوّن من 6 أرقام.", "Enter the 6-digit code.")}
    </>
  );
}
