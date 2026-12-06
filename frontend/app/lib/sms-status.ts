import type { SmsResult } from "../types/auth.types";
import { tx } from "@/app/lib/i18n";

// Codes go by SMS to Egyptian mobiles only; any other number gets
// sms.sent: false ("Sending is to Egyptian phones only"), and so does an
// Egyptian one when the SMS company refuses or is down.
export const smsNotSent = (sms: SmsResult | null | undefined) => !!sms && !sms.sent;

const egyptOnly = (sms: SmsResult) => /egypt/i.test(sms.error ?? "");

// Why no SMS arrived, in Arabic, for the page and the test box.
export function smsNotSentReason(sms: SmsResult): string {
  return egyptOnly(sms)
    ? tx("الرسائل النصية تصل حاليًا إلى الأرقام المصرية فقط.", "Text messages currently reach Egyptian numbers only.")
    : tx("تعذر إرسال الرسالة النصية الآن. اطلب الرمز مرة أخرى بعد قليل.", "Couldn't send the text message right now. Ask for the code again shortly.");
}

// The toast after asking for a code.
export function codeSentToast(sms: SmsResult | null | undefined, resend = false): string {
  if (smsNotSent(sms)) return tx("لم تُرسل رسالة نصية إلى هذا الرقم", "No text message was sent to this number");
  return resend ? tx("أرسلنا رمز تحقق جديدًا في رسالة نصية", "We sent a new verification code by SMS") : tx("أرسلنا رمز التحقق في رسالة نصية", "We sent the verification code by SMS");
}
