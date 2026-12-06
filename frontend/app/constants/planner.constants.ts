export const categoryStyles = {
  revision: {
    dot: "bg-amber-500 dark:bg-amber-700",
    border: "border-amber-500",
  },

  quiz: {
    dot: "bg-violet-500 dark:bg-violet-700",
    border: "border-violet-500",
  },

  lesson: {
    dot: "bg-blue-500 dark:bg-blue-700",
    border: "border-blue-500",
  },

  competition: {
    dot: "bg-rose-500 dark:bg-rose-700",
    border: "border-rose-500",
  },

  project: {
    dot: "bg-emerald-500 dark:bg-emerald-700",
    border: "border-emerald-500",
  },

  other: {
    dot: "bg-zinc-500",
    border: "border-zinc-500",
  },
} as const;

export const moodOptions = [
  {
    value: "ممتاز", // i18n-ok (unused)
    color: "bg-green-500 dark:bg-green-700",
  },
  {
    value: "جيد", // i18n-ok (unused)
    color: "bg-blue-500 dark:bg-blue-700",
  },
  {
    value: "متوسط", // i18n-ok (unused)
    color: "bg-orange-500 dark:bg-orange-700",
  },
  {
    value: "خامل", // i18n-ok (unused)
    color: "bg-orange-700 dark:bg-orange-800",
  },
];

export const API_ROUTES = {
  AUTH: {
    LOGIN: "/auth/login",
    REGISTER: "/auth/register",
    REFRESH: "/auth/refresh-token",
    GOOGLE: "/auth/google",
    // A Google account without a confirmed phone gets needsPhone: true from
    // GOOGLE; these two confirm one by SMS code, with the same idToken.
    GOOGLE_PHONE_REQUEST: "/auth/google/phone-request",
    GOOGLE_PHONE_VERIFY: "/auth/google/phone-verify",
    REGISTER_PHONE: "/auth/register-phone",
    LOGIN_PHONE: "/auth/phone-logIn-request",
    VERIFY_PHONE: "/auth/phone-verify",
    VERIFY_EMAIL: "/auth/verify-email",
    COMPLETE_PROFILE: "/auth/phone-complete-signup",
    LOGOUT: "/auth/logout",
    GUEST: "/auth/guest",
    // Profile page: add a phone (an account with none) or change it.
    CHANGE_PHONE_REQUEST: "/auth/change-phone-request",
    CHANGE_PHONE_CONFIRM: "/auth/change-phone-confirm",
  },

  // Reference lists for the enums the API stores (country, governorate).
  // Open endpoints — no token needed.
  LOOKUPS: {
    COUNTRIES: "/lookups/countries",
    EGYPTIAN_GOVERNORATES: "/lookups/egyptian-governorates",
    // 0 = Sunday … 6 = Saturday, already in display order (Saturday first).
    WEEK_DAYS: "/lookups/week-days",
    ERROR_CODES: "/lookups/error-codes",
    SUCCESS_CODES: "/lookups/success-codes",
    // The 10 things a teacher can let a tracking-table assistant do.
    ASSISTANT_PERMISSIONS: "/lookups/assistant-permissions",
    // Names for the performance report's standings and flags.
    PERFORMANCE_FLAGS: "/lookups/performance-flags",
  },

  SUBJECTS: {
    // The whole catalogue; the app asks for the user's own subjects
    // instead — their curriculum plus the ones they added themselves.
    GET_ALL: "/subjects",
    USER_SUBJECTS: "/subjects/customized-user-subjects",
    CUSTOMIZED: "/subjects/customized-subject",
    CUSTOMIZED_BY_ID: (id: string | number) => `/subjects/customized-subject/${id}`,
  },

  LESSONS: {
    // A subject's system lessons only; the app asks for the user's view
    // instead — the system lessons plus the ones they added themselves.
    GET_ALL: "/lessons",
    USER_LESSONS: "/lessons/customized-user-lessons",
    CUSTOMIZED: "/lessons/customized-lesson",
    CUSTOMIZED_BY_ID: (id: string | number) => `/lessons/customized-lesson/${id}`,
  },

  QUESTIONS: {
    BY_LESSON: "/questions/by-lesson",
    BY_CATEGORY_AND_LESSON: "/questions/by-category-and-lesson",
    // multipart/form-data: an information row with its MCQ card, and an
    // optional fill-in-the-blank card.
    ADD_USER_QUESTION: "/questions/add-user-question",
    START: (questionId: string | number) => `/questions/${questionId}/start`,
    END: (questionId: string | number) => `/questions/${questionId}/end`,
  },

  SPACED_REPETITION: {
    START: "/spaced-repetition/start",
    END: "/spaced-repetition/end",
    // The caller's plans whose next review falls in the window, soonest first.
    PLANS_FILTER: "/spaced-repetition/plans/filter",
    // Body { lessonId, category }: the current repetition starts over — its
    // finished questions count as unfinished again. The repetition number
    // and next review date stay as they are.
    RESTART: "/spaced-repetition/restart",
  },

  USERS: {
    CURRENT_USER: "/users/me",
    // The app's language toggle: { language: "ar" | "en" }.
    LANGUAGE: "/users/me/language",
    GOALS: "/users/goals",
    UPLOAD_PHOTO: "/users/upload-photo",
    UPDATE: (id: string) => `/users/${id}`,
    GOAL: (id: string | number) => `/users/goals/${id}`,
  },
  // Everything under the UserPreferences controller now lives beneath
  // /user-preferences/planner (see Swagger); the basic sleep/hours/pomodoro
  // preferences are the "basic" resource.
  USER_PREFERENCES: {
    GET: "/user-preferences/planner/basic",
    UPDATE: "/user-preferences/planner/basic",
    DELETE: "/user-preferences/planner/basic",
    POST: "/user-preferences/planner/basic",
  },
  // Spaced-repetition review gaps: one GET for everything (the student's
  // default, the system fallback, per-subject overrides), PUT/DELETE on the
  // collection for the default and on /{subjectId} for one subject.
  SPACED_REPETITION_INTERVALS: {
    ALL: "/user-preferences/spaced-repetition/intervals",
    SUBJECT: (subjectId: string | number) =>
      `/user-preferences/spaced-repetition/intervals/${subjectId}`,
  },
  COURSE_SCHEDULES: {
    GET_ALL:"/user-preferences/planner/courses-schedules",
    // Which curriculum subjects still have no schedule — the AI planner
    // needs every one of them before it can lay out a week.
    VALIDATE: "/user-preferences/planner/validate-courses-schedule",
    POST: "/user-preferences/planner/course-schedule",
    UPDATE: (id: string | number) => `/user-preferences/planner/courses-schedule/${id}`,
    DELETE: (id: string | number) => `/user-preferences/planner/courses-schedule/${id}`,
  },
  BUSY_TIMES: {
    GET_REPEATED: "/user-preferences/planner/busytime/repeated",
    POST: "/user-preferences/planner/busytime",
    UPDATE: (id: string | number) => `/user-preferences/planner/busytime/${id}`,
    DELETE: (id: string | number) => `/user-preferences/planner/busytime/${id}`,
  },
  STUDY_PLANS: {
    CREATE: "/study-plan/create",
    FILTER: "/study-plan/filter",
    PERFORMANCE_BY_RANGE: "/study-plan/user-performance-by-range",
    // Today only, no parameters; on every plan (the range is a plan feature).
    PERFORMANCE_TODAY: "/study-plan/user-performance",
    UPDATE: (id: string | number) => `/study-plan/${id}`,
    DELETE: (id: string | number) => `/study-plan/${id}`,
    TOGGLE_STATUS: (id: string | number) => `/study-plan/${id}/toggle-study-plan-status`,
  },
  AI: {
    PLAN_WITH_AI: "/ai/plan-with-ai",
  },

  STUDY_SESSIONS: {
    CREATE: "/study-session/create",
    MANUALLY_COMPLETED: "/study-session/manually-completed-session",
    // What the student is in the middle of: a running session, or the break
    // after one (204 when neither) — with server-computed elapsed times.
    ACTIVE: "/study-session/active",
    GET_BY_ID: (id: string | number) => `/study-session/${id}`,
    UPDATE: (id: string | number) => `/study-session/${id}`,
    DELETE: (id: string | number) => `/study-session/${id}`,
    START: (id: string | number) => `/study-session/${id}/start`,
    END: (id: string | number) => `/study-session/${id}/end`,
    PAUSE: (id: string | number) => `/study-session/${id}/pause`,
    ADD_TIME: (id: string | number) => `/study-session/${id}/add-time`,
    // The extra-minutes timer after a session ends: whether to show it and
    // from where (204 when not), and the "don't add them" answer.
    ADDITIONAL_TIME: "/study-session/additional-time",
    IGNORE_ADDITIONAL_TIME: (id: string | number) => `/study-session/${id}/ignore-additional-time`,
    // A session the backend marked Missed (app closed mid-session), kept by the user.
    CONFIRM_COMPLETED: (id: string | number) => `/study-session/${id}/confirm-completed`,
    BREAK_START:(id: string | number) => `/study-session/${id}/break-start`,
    BREAK_END: (id: string | number) => `/study-session/${id}/break-end`,
  },
};
