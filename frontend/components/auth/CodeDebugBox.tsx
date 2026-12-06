"use client";

import { useAuthStore } from "@/app/lib/auth.store";
import { useI18n } from "@/app/hooks/useI18n";

// Test only: the server returns the code (sms.otp) and the message text with
// every send, whether or not the SMS went out. Remove this box before launch.
export default function CodeDebugBox() {
  const { t } = useI18n();
  const sms = useAuthStore((state) => state.sms);
  if (!sms?.text && !sms?.otp) return null;

  return (
    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-6 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <p className="font-semibold">
        {sms.sent
          ? t("للاختبار فقط: نص الرسالة المرسلة", "Testing only: the text of the message sent")
          : t("للاختبار فقط: لم تُرسل رسالة نصية", "Testing only: no SMS was sent")}
      </p>
      <p dir="auto" className="whitespace-pre-line">
        {sms.text ?? `${t("رمز التحقق", "Verification code")}: ${sms.otp}`}
      </p>
    </div>
  );
}
