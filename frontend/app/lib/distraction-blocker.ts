import axios from "axios";
import { toast } from "sonner";
import { getApiErrorMessage, getCodedApiError, isAuthGateError } from "./api-error";
import { parseMoment } from "./date";
import { BLOCKER_LIMITS } from "../constants/distraction-blocker.constants";
import {
  BlockerErrorBody,
  BlockerSettings,
  BlockSchedule,
  BlockScheduleInput,
} from "../types/distraction-blocker.types";
import { dateFormat, tx, isEnglish } from "@/app/lib/i18n";

// unlockedUntil, a session's plannedEndTime…: UTC moments (see lib/date).
export const parseUtc = (value: string | null | undefined): Date | null => parseMoment(value);

const clockFormat = dateFormat("ar-EG-u-nu-latn", {
  hour: "numeric",
  minute: "2-digit",
});

export const formatClock = (date: Date) => clockFormat.format(date);

// "17:00:00" (what the API returns) → "17:00" (what it takes, and what a
// time input holds).
export const toHHmm = (time: string | null | undefined) => (time ? time.slice(0, 5) : "");

// "17:00" → "5:00 م". Schedule times are the phone's wall clock, not UTC.
export function formatTimeOfDay(time: string | null | undefined): string {
  const [hours, minutes] = toHHmm(time).split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "";
  return clockFormat.format(new Date(2000, 0, 1, hours, minutes));
}

// An end before the start means the window runs past midnight.
export const crossesMidnight = (start: string | null | undefined, end: string | null | undefined) =>
  Boolean(start && end) && toHHmm(end) < toHHmm(start);

// The lock is in force unless a mentor's code opened it and that window
// hasn't passed yet.
export function isBlockerLocked(
  settings: Pick<BlockerSettings, "lockedByMentor" | "unlockedUntil"> | undefined,
  now = Date.now(),
): boolean {
  if (!settings?.lockedByMentor) return false;
  const until = parseUtc(settings.unlockedUntil);
  return !until || until.getTime() <= now;
}

// Mirrors what the server keeps: the host only, lower-case, without "www.".
// Returns null for anything that isn't a website. The server has the final
// word; this only catches typos before a save.
export function normalizeWebsite(input: string): string | null {
  const raw = input.trim().toLowerCase();
  if (!raw || /\s/.test(raw) || raw.length > BLOCKER_LIMITS.ENTRY_LENGTH) return null;

  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(raw) ? raw : `http://${raw}`).hostname;
  } catch {
    return null;
  }

  host = host.replace(/^www\./, "").replace(/\.$/, "");
  return /^([a-z0-9-]+\.)+[a-z0-9-]{2,}$/.test(host) ? host : null;
}

// PUT /schedules/{id} takes the whole schedule, so a one-field change (the
// on/off switch) still sends everything back.
export function scheduleToInput(
  schedule: BlockSchedule,
  patch: Partial<BlockScheduleInput> = {},
): BlockScheduleInput {
  const base: BlockScheduleInput = schedule.blockUntilPlanCompleted
    ? { days: schedule.days, blockUntilPlanCompleted: true, isEnabled: schedule.isEnabled }
    : {
        days: schedule.days,
        blockUntilPlanCompleted: false,
        startTime: toHHmm(schedule.startTime),
        endTime: toHHmm(schedule.endTime),
        isEnabled: schedule.isEnabled,
      };
  return { ...base, ...patch };
}

// ---------------------------------------------------------------------------
// Errors. The mentor lock, the running block and the unlock flow come back
// as { error: { code, message, details } }; every other rule is a plain
// English sentence in `message`. Both are turned into Arabic here.
// ---------------------------------------------------------------------------

export const getBlockerError = (error: unknown) =>
  getCodedApiError<BlockerErrorBody["details"]>(error) as BlockerErrorBody | null;

const DAY_NAMES_AR: Record<string, string> = {
  Saturday: "السبت", // i18n-ok
  Sunday: "الأحد", // i18n-ok
  Monday: "الاثنين", // i18n-ok
  Tuesday: "الثلاثاء", // i18n-ok
  Wednesday: "الأربعاء", // i18n-ok
  Thursday: "الخميس", // i18n-ok
  Friday: "الجمعة", // i18n-ok
};

// Functions, so each text is read in the current language.
const RULE_MESSAGES: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/^Set up your planner preferences/i, () => tx("اضبط تفضيلات المخطط أولًا، ثم عُد لإعداد منع المشتتات.", "Set your planner preferences first, then come back to set up the distraction blocker.")],
  [/^'(.+)' is not a valid website/i, (m) => tx(`«${m[1]}» ليس موقعًا صالحًا.`, `"${m[1]}" isn't a valid website.`)],
  [/^An app id cannot be longer/i, () => tx(`معرّف التطبيق لا يزيد عن ${BLOCKER_LIMITS.ENTRY_LENGTH} حرفًا.`, `An app id is at most ${BLOCKER_LIMITS.ENTRY_LENGTH} characters.`)],
  [/^A website cannot be longer/i, () => tx(`الموقع لا يزيد عن ${BLOCKER_LIMITS.ENTRY_LENGTH} حرفًا.`, `A website is at most ${BLOCKER_LIMITS.ENTRY_LENGTH} characters.`)],
  [/^You can allow at most/i, () => tx(`يمكنك السماح بـ ${BLOCKER_LIMITS.APPS} تطبيق على الأكثر.`, `You can allow at most ${BLOCKER_LIMITS.APPS} apps.`)],
  [/^You can block at most/i, () => tx(`يمكنك حجب ${BLOCKER_LIMITS.WEBSITES} موقع على الأكثر.`, `You can block at most ${BLOCKER_LIMITS.WEBSITES} sites.`)],
  [/^Choose at least one day/i, () => tx("اختر يومًا واحدًا على الأقل.", "Choose at least one day.")],
  [/^Days must be between/i, () => tx("أحد الأيام المختارة غير صالح.", "One of the chosen days isn't valid.")],
  [/^StartTime and EndTime are required/i, () => tx("حدد وقت بداية الحجب ونهايته.", "Set the blocking start and end times.")],
  [/^StartTime and EndTime cannot be the same/i, () => tx("وقت البداية والنهاية لا يمكن أن يتطابقا.", "The start and end times can't be the same.")],
  [/has no StartTime or EndTime/i, () => tx("جدول «حتى إنهاء الخطة» لا يأخذ وقت بداية أو نهاية.", "An \"Until the plan is done\" schedule takes no start or end time.")],
  [
    /^These days already have a 'block until plan is completed' schedule: (.+?)\.?$/i,
    (m) =>
      tx(
        `هذه الأيام لها جدول «حتى إنهاء الخطة» مفعّل بالفعل: ${m[1]
          .split(/,\s*/)
          .map((day) => DAY_NAMES_AR[day] ?? day)
          .join("، ")}.`, // i18n-ok
        `These days already have an "Until the plan is done" schedule on: ${m[1].split(/,\s*/).join(", ")}.`,
      ),
  ],
  [/^Block schedule not found/i, () => tx("لم يُعثر على هذا الجدول، ربما حُذف من جهاز آخر.", "This schedule wasn't found; it may have been deleted from another device.")],
];

// Arabic agreement: 1 محاولة, 2 محاولتان, 3–10 محاولات, 11+ محاولة.
const formatAttemptsLeft = (count: number) => {
  if (isEnglish()) return count <= 0 ? "No attempts left." : count === 1 ? "1 attempt left." : `${count} attempts left.`;
  if (count <= 0) return "لم تبقَ محاولات."; // i18n-ok
  if (count === 1) return "بقيت محاولة واحدة."; // i18n-ok
  if (count === 2) return "بقيت محاولتان."; // i18n-ok
  if (count <= 10) return `بقيت ${count} محاولات.`; // i18n-ok
  return `بقيت ${count} محاولة.`; // i18n-ok
};

export function blockerErrorMessage(error: unknown): string {
  const coded = getBlockerError(error);
  if (coded) {
    switch (coded.code) {
      case "blocker_locked":
        return tx("قفل مشرفك هذه الإعدادات. اطلب منه رمزًا لتعديلها.", "Your mentor locked these settings. Ask them for a code to edit them.");
      case "block_running": {
        const endsAt = parseUtc(coded.details?.endsAt);
        return endsAt
          ? tx(`يعمل حجب الآن على هاتفك حتى ${formatClock(endsAt)}. عدّل بعد انتهائه.`, `Blocking is running on your phone until ${formatClock(endsAt)}. Edit once it ends.`)
          : tx("يعمل حجب الآن على هاتفك. عدّل بعد انتهائه.", "Blocking is running on your phone. Edit once it ends.");
      }
      case "blocker_not_locked":
        return tx("إعداداتك ليست مقفلة الآن.", "Your settings aren't locked right now.");
      case "cooldown":
        return coded.details?.retryAfterSeconds
          ? tx(`انتظر ${coded.details.retryAfterSeconds} ثانية قبل طلب رمز جديد.`, `Wait ${coded.details.retryAfterSeconds} seconds before asking for a new code.`)
          : tx("انتظر قليلًا قبل طلب رمز جديد.", "Wait a little before asking for a new code.");
      case "unlock_code_invalid":
        return coded.details?.attemptsLeft !== undefined
          ? tx(`رمز غير صحيح. ${formatAttemptsLeft(coded.details.attemptsLeft)}`, `Wrong code. ${formatAttemptsLeft(coded.details.attemptsLeft)}`)
          : tx("رمز غير صحيح.", "Wrong code.");
      case "unlock_code_expired":
        return tx("انتهت صلاحية هذا الرمز. اطلب رمزًا جديدًا من مشرفك.", "This code has expired. Ask your mentor for a new one.");
      case "validation_error":
        return tx("بعض البيانات المرسلة غير صالحة.", "Some of the data sent isn't valid.");
      default:
        // The server's Arabic catalogue; coded.message is English.
        return getApiErrorMessage(error);
    }
  }

  const message = getApiErrorMessage(error);
  for (const [pattern, text] of RULE_MESSAGES) {
    const match = message.match(pattern);
    if (match) return text(match);
  }
  return message;
}

export const isPlannerPreferencesMissing = (error: unknown) =>
  /^Set up your planner preferences/i.test(getApiErrorMessage(error));

export function toastBlockerError(label: string, error: unknown): void {
  // The signup/subscribe popup is already explaining this one.
  if (isAuthGateError(error)) return;

  console.error(label, axios.isAxiosError(error) ? error.response?.data : error);
  toast.error(label, { description: blockerErrorMessage(error) });
}
