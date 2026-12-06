import axios from "axios";
import { toast } from "sonner";
import { getApiErrorMessage, getCodedApiError, isAuthGateError } from "./api-error";
import { MAX_MENTORS } from "../constants/mentorship.constants";
import { Mentee, MentorPrivileges } from "../types/mentorship.types";
import { tx, isEnglish } from "@/app/lib/i18n";

// Arabic agreement by count: 1 خطة واحدة, 2 خطتان, 3–10 خطط, 11+ (and 0)
// back to the singular — "5 خطة" or "12 خطط" read as plainly wrong.
const counted =
  (one: string, two: string, few: string, many: string, english: string) =>
  (count: number) => {
    if (isEnglish()) return `${count} ${english}${count === 1 ? "" : "s"}`;
    if (count === 1) return one;
    if (count === 2) return two;
    if (count >= 3 && count <= 10) return `${count} ${few}`;
    return `${count} ${many}`;
  };

export const formatPlans = counted("خطة واحدة", "خطتان", "خطط", "خطة", "plan"); // i18n-ok
export const formatSessions = counted("جلسة واحدة", "جلستان", "جلسات", "جلسة", "session"); // i18n-ok
export const formatDays = counted("يوم واحد", "يومان", "أيام", "يومًا", "day"); // i18n-ok

// A change the mentor has to answer: a privilege the student switched off,
// or a request to end the link.
// A paused mentor can't approve or reject: the student's changes apply
// without them, so nothing waits on them.
export const awaitsApproval = (link: Pick<Mentee, "removalRequested" | "endRequested" | "paused">) =>
  !link.paused && (link.removalRequested.length > 0 || link.endRequested);

export const hasAnyPrivilege = (privileges: MentorPrivileges) =>
  privileges.canViewPerformance || privileges.canViewBlocker || privileges.canLockBlocker;

export function mentorshipErrorMessage(error: unknown): string {
  const coded = getCodedApiError<{ max?: number }>(error);
  if (!coded) return getApiErrorMessage(error);

  switch (coded.code) {
    case "invalid_phone":
      return tx("أدخل رقم موبايل مصري صحيح.", "Enter a valid Egyptian mobile number.");
    case "user_not_found":
      return tx("لا يوجد حساب في متقن بهذا الرقم. اطلب من صاحبه إنشاء حساب أولًا.", "No Motqin account has this number. Ask its owner to sign up first.");
    case "cannot_mentor_self":
      return tx("لا يمكنك أن تكون مشرف نفسك.", "You can't be your own mentor.");
    case "mentor_request_exists":
      return tx("أرسلت دعوة لهذا الشخص من قبل، أو هو مشرفك بالفعل.", "You already invited this person, or they're already your mentor.");
    case "mentor_limit_reached":
      return tx(
        `يمكنك إضافة ${coded.details?.max ?? MAX_MENTORS} مشرفين على الأكثر، والدعوات المعلّقة منهم.`,
        `You can add at most ${coded.details?.max ?? MAX_MENTORS} mentors, pending invitations included.`,
      );
    case "mentee_limit_reached":
      return tx("هذا الشخص لا يستطيع متابعة متعلمين أكثر.", "This person can't follow any more learners.");
    case "mentorship_not_found":
      return tx("لم نعثر على هذه المتابعة، ربما انتهت.", "We couldn't find this link; it may have ended.");
    case "mentorship_not_active":
      return tx("هذه المتابعة لم تبدأ بعد أو انتهت.", "This link hasn't started yet or has ended.");
    case "mentorship_not_pending":
      return tx("تم الرد على هذا الطلب بالفعل.", "This request was already answered.");
    case "lock_held_by_another_mentor":
      return tx("مشرف آخر يحمل قفل الحجب. مشرف واحد فقط يمكنه حمله.", "Another mentor holds the blocking lock. Only one mentor can hold it.");
    case "edited_elsewhere":
      return tx("تغيّرت هذه البيانات في اللحظة نفسها من مكان آخر. حدّث الصفحة وحاول مجددًا.", "This data changed at the same moment somewhere else. Refresh the page and try again.");
    case "no_change_pending":
      return tx("لا يوجد طلب بانتظار موافقتك.", "No request is waiting for your approval.");
    case "validation_error":
      return tx("بعض البيانات المرسلة غير صالحة.", "Some of the data sent isn't valid.");
    default:
      // The server's Arabic catalogue; coded.message is English.
      return getApiErrorMessage(error);
  }
}

export function toastMentorshipError(label: string, error: unknown): void {
  // registration_required (guests) opens the signup popup instead.
  if (isAuthGateError(error)) return;

  console.error(label, axios.isAxiosError(error) ? error.response?.data : error);
  toast.error(label, { description: mentorshipErrorMessage(error) });
}
