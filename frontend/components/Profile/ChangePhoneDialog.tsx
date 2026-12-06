"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import CustomButton from "@/components/CustomButton";
import CustomInput from "@/components/CustomInput";
import PhoneField from "@/components/auth/PhoneField";
import CodeDebugBox from "@/components/auth/CodeDebugBox";
import CodeSentText from "@/components/auth/CodeSentText";
import { useSecondsUntil } from "@/app/hooks/useSecondsUntil";
import { codeSentToast } from "@/app/lib/sms-status";
import { authService } from "@/app/services/auth.services";
import { authStorage } from "@/app/lib/auth-storage";
import { useAuthStore } from "@/app/lib/auth.store";
import { authFieldErrors } from "@/app/lib/auth-field-errors";
import { codeResultOf } from "@/app/types/auth.types";
import { otpErrorMessage, otpRetryAfterSeconds } from "@/app/lib/otp-errors";
import { EMPTY_PHONE, phoneRequiredMessage, PhoneValue, phoneForApi } from "@/app/lib/phone";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

interface ChangePhoneDialogProps {
  // true: the account has no number yet («أضف رقم هاتفك»).
  adding: boolean;
  onClose: () => void;
}

/**
 * Adds or changes the account's phone: an SMS code to the new number
 * (POST /auth/change-phone-request), then the code
 * (POST /auth/change-phone-confirm), which answers a new token pair.
 */
export default function ChangePhoneDialog({ adding, onClose }: ChangePhoneDialogProps) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const setSms = useAuthStore((state) => state.setSms);

  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState<PhoneValue>(EMPTY_PHONE);
  // As sent ("+" + code + typed; the confirm call sends the same string)
  // and as the server writes it back (sms.to), to show.
  const [newPhoneNumber, setNewPhoneNumber] = useState("");
  const [newPhoneDisplay, setNewPhoneDisplay] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  // When a new code may be asked for: resendCooldownSeconds of the last
  // answer (120 after an SMS, 0 when none went out) or a 429's wait.
  const [resendAt, setResendAt] = useState(0);
  const cooldown = useSecondsUntil(resendAt);
  const [resendsRemaining, setResendsRemaining] = useState(1);

  const request = useMutation({ mutationFn: authService.changePhoneRequest });
  const confirm = useMutation({ mutationFn: authService.changePhoneConfirm });
  const busy = request.isPending || confirm.isPending;

  // The SMS answer (and the test-only code box) belong to this dialog while
  // it's open.
  useEffect(() => () => setSms(null), [setSms]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, busy]);

  const sendCode = async (number: string) => {
    setError(null);
    try {
      const data = await request.mutateAsync(number);
      setNewPhoneNumber(number);
      setNewPhoneDisplay(codeResultOf(data)?.to || number);
      setResendAt(Date.now() + data.resendCooldownSeconds * 1000);
      setResendsRemaining(data.resendsRemaining);
      setSms(codeResultOf(data));
      toast.success(codeSentToast(codeResultOf(data), step === "code"));
      setStep("code");
    } catch (err) {
      const retryAfter = otpRetryAfterSeconds(err);
      if (retryAfter) setResendAt(Date.now() + retryAfter * 1000);
      setError(authFieldErrors(err)?.NewPhoneNumber ?? otpErrorMessage(err));
    }
  };

  const submitPhone = () => {
    const number = phoneForApi(phone);
    if (!number) {
      setError(phoneRequiredMessage());
      return;
    }
    void sendCode(number);
  };

  const submitCode = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError(t("رمز التحقق 6 أرقام.", "The verification code is 6 digits."));
      return;
    }
    setError(null);
    try {
      const data = await confirm.mutateAsync({ newPhoneNumber, code });
      authStorage.setTokens(data.token.token, data.token.refreshToken);
      await queryClient.invalidateQueries({ queryKey: ["current-user"] });
      if (adding) toastSuccess("تمت إضافة رقم هاتفك", "Your phone number was added");
      else toastSuccess("تم تغيير رقم هاتفك", "Your phone number was changed");
      onClose();
    } catch (err) {
      setError(otpErrorMessage(err));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-phone-title"
      onClick={() => !busy && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white shadow-xl dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
          <h2 id="change-phone-title" className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {adding ? t("أضف رقم هاتفك", "Add your phone number") : t("تغيير رقم الهاتف", "Change your phone number")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t("إغلاق", "Close")}
            className="flex size-8 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X size={18} />
          </button>
        </div>

        {step === "phone" ? (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              submitPhone();
            }}
            className="flex flex-col gap-5 px-6 py-5"
          >
            <p className="text-sm leading-7 text-zinc-500 dark:text-zinc-400">
              {t("سنرسل رمز تحقق في رسالة نصية إلى الرقم الجديد.", "We'll text a verification code to the new number.")}
            </p>
            <PhoneField
              label={adding ? t("رقم الهاتف", "Phone number") : t("الرقم الجديد", "New number")}
              value={phone}
              autoFocus
              onChange={(next) => {
                setPhone(next);
                setError(null);
              }}
              error={error ?? undefined}
            />
            <CustomButton
              title={request.isPending ? t("جارٍ الإرسال...", "Sending...") : t("إرسال الرمز", "Send the code")}
              type="submit"
              className="w-full font-semibold"
              disabled={request.isPending || cooldown > 0}
            />
            {cooldown > 0 && (
              <p className="-mt-2 text-center text-sm text-zinc-500">{t(`يمكنك طلب رمز بعد ${cooldown} ثانية`, `You can ask for a code in ${cooldown}s`)}</p>
            )}
          </form>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void submitCode();
            }}
            className="flex flex-col gap-5 px-6 py-5"
          >
            <p className="text-sm leading-7 text-zinc-500 dark:text-zinc-400">
              <CodeSentText to={newPhoneDisplay} />
            </p>
            <CustomInput
              label={t("رمز التحقق", "Verification code")}
              placeholder="123456"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              autoFocus
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                setError(null);
              }}
              error={error ?? undefined}
            />
            <CodeDebugBox />
            <CustomButton
              title={confirm.isPending ? t("جارٍ التحقق...", "Checking...") : t("تأكيد", "Confirm")}
              type="submit"
              className="w-full font-semibold"
              disabled={confirm.isPending}
            />
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => void sendCode(newPhoneNumber)}
                disabled={request.isPending || cooldown > 0 || resendsRemaining <= 0}
                className="font-medium text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-zinc-400 disabled:no-underline dark:text-blue-400"
              >
                {resendsRemaining <= 0
                  ? t("تم استنفاد عدد المحاولات", "No attempts left")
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
                className="font-semibold text-zinc-700 hover:text-blue-600 dark:text-zinc-300 dark:hover:text-blue-300"
              >
                {t("تغيير الرقم", "Change the number")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
