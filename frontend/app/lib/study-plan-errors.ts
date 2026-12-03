import { getApiErrorStatus, getCodedApiError } from "@/app/lib/api-error";
import axios from "axios";

// The study-plan endpoints answer most refusals with an English
// { message } — these are the Arabic texts the Study Plan Front Guide gives
// for each. Matched on a piece of the message, since some carry numbers.
const MESSAGES: [match: string, arabic: string][] = [
  // While "block until plan is completed" is on today (1 Dec 2026).
  ["take a plan out of performance", "لا يمكن استبعاد المهمة من الأداء أثناء تفعيل الحظر حتى إنهاء الخطة"],
  ["move today's plan", "لا يمكن نقل مهمة اليوم إلى يوم آخر أثناء تفعيل الحظر حتى إنهاء الخطة"],
  ["delete today's plan", "لا يمكن حذف مهمة اليوم أثناء تفعيل الحظر حتى إنهاء الخطة"],
  ["Cannot plan for previous days", "لا يمكن اختيار يوم سابق للمهمة"],
  ["must be between 1 and 720", "مدة المهمة من 1 إلى 720 دقيقة"],
  ["already completed or in progress", "المدة أقل من الوقت الذي أنجزته بالفعل"],
  ["list of plans cannot be empty", "أضف مهمة واحدة على الأقل"],
];

/**
 * The Arabic message for a refused study-plan request, or `fallback` when
 * the refusal isn't one the guide lists.
 */
export function studyPlanErrorMessage(error: unknown, fallback: string): string {
  const coded = getCodedApiError(error);
  if (coded?.code === "plan_not_found") return "المهمة غير موجودة";
  if (coded?.code === "validation_error") return "بعض البيانات المدخلة غير صحيحة";

  const body = axios.isAxiosError(error) ? error.response?.data : undefined;
  const message =
    typeof body === "string"
      ? body
      : body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : "";
  const known = MESSAGES.find(([match]) => message.includes(match));
  if (known) return known[1];

  if (getApiErrorStatus(error) === 404) return "المهمة غير موجودة";
  return fallback;
}
