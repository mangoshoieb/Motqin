import { MentorPrivilegeName, MentorPrivileges } from "../types/mentorship.types";
import { tx } from "@/app/lib/i18n";

const BASE = "/mentorship";

export const MENTORSHIP_ROUTES = {
  // Student side
  REQUESTS: `${BASE}/requests`,
  MY_MENTORS: `${BASE}/my-mentors`,
  PRIVILEGES: (id: number) => `${BASE}/${id}/privileges`,
  END: (id: number) => `${BASE}/${id}/end`,

  // Mentor side
  INCOMING: `${BASE}/requests/incoming`,
  ACCEPT: (id: number) => `${BASE}/${id}/accept`,
  DECLINE: (id: number) => `${BASE}/${id}/decline`,
  MENTEES: `${BASE}/mentees`,
  MENTEE: (id: number) => `${BASE}/mentees/${id}`,
  APPROVE_CHANGE: (id: number) => `${BASE}/${id}/approve-change`,
  REJECT_CHANGE: (id: number) => `${BASE}/${id}/reject-change`,
  UNLINK: (id: number) => `${BASE}/${id}/unlink-mentorship`,
};

// Waiting requests count towards it.
export const MAX_MENTORS = 10;

export const MENTOR_PRIVILEGES: {
  key: keyof MentorPrivileges;
  name: MentorPrivilegeName;
  label: string;
  short: string;
  description: string;
}[] = [
  {
    key: "canViewPerformance",
    name: "ViewPerformance",
    get label() { return tx("رؤية أدائي", "See my performance"); },
    get short() { return tx("الأداء", "Performance"); },
    get description() { return tx("إنجازك اليوم وآخر 7 أيام: الخطط والجلسات ودقائق المذاكرة.", "What you did today and over the last 7 days: plans, sessions and study minutes."); },
  },
  {
    key: "canViewBlocker",
    name: "ViewBlocker",
    get label() { return tx("رؤية إعدادات الحجب", "See blocking settings"); },
    get short() { return tx("الحجب", "Blocking"); },
    get description() { return tx("إعدادات منع المشتتات وجداول الحجب، دون أن يغيّرها.", "Your distraction-blocking settings and schedules, without changing them."); },
  },
  {
    key: "canLockBlocker",
    name: "LockBlocker",
    get label() { return tx("قفل الحجب", "Lock blocking"); },
    get short() { return tx("القفل", "Lock"); },
    get description() {
      return tx(
        "تغيير إعدادات الحجب أو تعديل جداوله وحذفها يحتاج رمزًا من هذا المشرف. مشرف واحد فقط يحمله، ويشمل رؤية الحجب.",
        "Changing blocking settings or editing and deleting its schedules needs a code from this mentor. Only one mentor holds it, and it includes seeing the blocking.",
      );
    },
  },
];

// Getters, so the labels follow the language toggle.
export const PRIVILEGE_LABEL = Object.defineProperties(
  {},
  Object.fromEntries(MENTOR_PRIVILEGES.map((privilege) => [privilege.name, { get: () => privilege.label, enumerable: true }])),
) as Record<MentorPrivilegeName, string>;
