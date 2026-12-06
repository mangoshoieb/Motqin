import axios from "axios";
import { getApiErrorMessage, getCodedApiError } from "./api-error";
import { fieldMessage } from "./auth-field-errors";
import { type Bilingual, tx } from "@/app/lib/i18n";

// The auth endpoints answer in a flat { message, code?, retryAfterSeconds?,
// blocked? } shape (validation errors aside), with English messages. One
// place turns all of them into Arabic for the phone, Google and resend flows.
type OtpErrorBody = {
  message?: string;
  code?: string;
  retryAfterSeconds?: number;
  blocked?: boolean;
};

const bodyOf = (error: unknown): OtpErrorBody | undefined =>
  axios.isAxiosError(error) ? (error.response?.data as OtpErrorBody | undefined) : undefined;

// 429: how long before another code can be asked for.
export function otpRetryAfterSeconds(error: unknown): number | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 429) return null;
  // Never a fixed guess: the server always says; 120 s is its own cooldown.
  return bodyOf(error)?.retryAfterSeconds ?? 120;
}

const MESSAGES: [RegExp, Bilingual][] = [
  [/^Invalid (or expired )?(verification )?code/i, { ar: "رمز التحقق غير صحيح.", en: "The verification code is wrong." }],
  [/expired/i, { ar: "انتهت صلاحية الرمز. اطلب رمزًا جديدًا.", en: "The code has expired. Ask for a new one." }],
  [/already your phone number/i, { ar: "هذا رقمك الحالي.", en: "This is already your number." }],
  [/^No pending phone-change request/i, { ar: "اطلب رمزًا جديدًا.", en: "Ask for a new code." }],
  [/^No (pending authentication|code was requested)/i, { ar: "لم يُطلب رمز لهذا الرقم بعد. اطلب رمزًا جديدًا.", en: "No code was asked for this number yet. Ask for a new one." }],
  [/already (used|in use) by another account/i, { ar: "هذا الرقم مستخدم في حساب آخر.", en: "This number is used by another account." }],
  [/must verify your phone/i, { ar: "أكّد رقم هاتفك أولًا.", en: "Confirm your phone number first." }],
];

export function otpErrorMessage(error: unknown): string {
  const body = bodyOf(error);
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;

  if (status === 429) {
    const seconds = body?.retryAfterSeconds ?? 120;
    // otp_blocked: 3 SMS in 20 minutes; retryAfterSeconds 1197 → 20.
    return body?.blocked
      ? tx(
          `طلبت رموزًا كثيرة. حاول مرة أخرى بعد ${Math.max(1, Math.ceil(seconds / 60))} دقيقة.`,
          `You asked for too many codes. Try again in ${Math.max(1, Math.ceil(seconds / 60))} minutes.`,
        )
      : tx(`انتظر ${seconds} ثانية قبل طلب رمز جديد.`, `Wait ${seconds} seconds before asking for a new code.`);
  }

  switch (body?.code) {
    case "otp_send_failed":
      return tx("تعذر إرسال الرمز. حاول مرة أخرى بعد قليل.", "Couldn't send the code. Try again shortly.");
    case "otp_too_many_attempts":
      return tx("أدخلت رمزًا خاطئًا 5 مرات. اطلب رمزًا جديدًا.", "You entered a wrong code 5 times. Ask for a new one.");
    case "google_token_invalid":
      return tx("انتهت جلسة تسجيل الدخول بجوجل. ابدأ من جديد.", "The Google sign-in session ended. Start again.");
  }

  // validation_error / invalid_inviter_code: the server's own Arabic text
  // (also shown under the field by pages that have one).
  const coded = getCodedApiError<Record<string, string[] | string>>(error);
  if (coded?.code === "validation_error" || coded?.code === "invalid_inviter_code") {
    const first = Object.values(coded.details ?? {})[0];
    const message = Array.isArray(first) ? first[0] : first;
    return typeof message === "string" && message ? fieldMessage(message) : tx("بعض البيانات المدخلة غير صحيحة", "Some of the entered data isn't valid");
  }

  const message = body?.message ?? "";
  for (const [pattern, text] of MESSAGES) {
    if (pattern.test(message)) return tx(text);
  }
  return getApiErrorMessage(error);
}

export const isGoogleTokenInvalid = (error: unknown) => bodyOf(error)?.code === "google_token_invalid";
