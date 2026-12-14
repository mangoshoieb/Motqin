import { getApiErrorStatus, getCodedApiError } from "@/app/lib/api-error";
import axios from "axios";
import type { Bilingual } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n";
import { errorCodeMessage } from "@/app/lib/error-codes";

// The study-plan endpoints answer most refusals with an English
// error.message — these are the Arabic texts the Study Plan Front Guide gives
// for each. Matched on a piece of the message, since some carry numbers.
const MESSAGES: [match: string, text: Bilingual][] = [
  // While "block until plan is completed" is on today (1 Dec 2026).
  ["take a plan out of performance", { ar: "لا يمكن استبعاد المهمة من الأداء أثناء تفعيل الحظر حتى إنهاء الخطة", en: "A task can't be taken out of performance while blocking is on until the plan is finished" }],
  ["move today's plan", { ar: "لا يمكن نقل مهمة اليوم إلى يوم آخر أثناء تفعيل الحظر حتى إنهاء الخطة", en: "Today's task can't be moved to another day while blocking is on until the plan is finished" }],
  ["delete today's plan", { ar: "لا يمكن حذف مهمة اليوم أثناء تفعيل الحظر حتى إنهاء الخطة", en: "Today's task can't be deleted while blocking is on until the plan is finished" }],
  ["Cannot plan for previous days", { ar: "لا يمكن اختيار يوم سابق للمهمة", en: "A task can't be planned for a past day" }],
  ["must be between 1 and 720", { ar: "مدة المهمة من 1 إلى 720 دقيقة", en: "A task lasts 1 to 720 minutes" }],
  ["already completed or in progress", { ar: "المدة أقل من الوقت الذي أنجزته بالفعل", en: "The duration is shorter than the time you've already done" }],
  ["list of plans cannot be empty", { ar: "أضف مهمة واحدة على الأقل", en: "Add at least one task" }],
];

/**
 * The message for a refused study-plan request, or `fallback` when the
 * refusal isn't one the guide lists.
 * → the server's body is `{ success, data, error: { code, message } }`
 * → gate refusals (sign-up / limits, 403) show their own sheet: callers skip
 *   them with `isAuthGateError` so the student doesn't get two messages
 */
export function studyPlanErrorMessage(error: unknown, fallback: string): string {
  const coded = getCodedApiError(error);

  // → refusals that share `invalid_input` differ only by their English message
  const message = coded?.message ?? legacyMessage(error);
  const known = MESSAGES.find(([match]) => message.includes(match));
  if (known) return tx(known[1]);

  if (coded?.code === "plan_not_found") return tx("المهمة غير موجودة", "The task wasn't found");
  if (coded?.code === "invalid_input") return tx("بعض البيانات المدخلة غير صحيحة", "Some of the entered data isn't valid");
  const byCode = errorCodeMessage(coded?.code);
  if (byCode) return byCode;

  if (getApiErrorStatus(error) === 404) return tx("المهمة غير موجودة", "The task wasn't found");
  return fallback;
}

/** An older body: a plain string or `{ message }`. */
function legacyMessage(error: unknown): string {
  const body = axios.isAxiosError(error) ? error.response?.data : undefined;
  if (typeof body === "string") return body;
  if (body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string") {
    return (body as { message: string }).message;
  }
  return "";
}
