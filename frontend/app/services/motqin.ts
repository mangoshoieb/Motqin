import { API_ROUTES } from "../constants/planner.constants";
import axiosInstance from "../lib/axios";



interface CourseSchedulePayload {
  subjectId: number;
  startTime: string;
  endTime: string;
}

export interface CourseSchedule extends CourseSchedulePayload {
  id: number;
  // The server's name for the subject (also for subjects not in the picker's list).
  subjectName?: string;
}

export type BusyTimeMode = "range" | "duration";

export interface BusyTimePayload {
  startTime?: string;
  endTime?: string;
  durationInMinutes?: number;
  isRepeated: boolean;
  startDate?: string;
  endDate?: string;
  title: string;
}

export interface BusyTime extends BusyTimePayload {
  id: number;
}

// A user-defined goal (e.g. "الحصول على درجة كاملة في الرياضيات"). Its id is
// what study plans / sessions carry as `goalCategoryId`.
export interface UserGoalPayload {
  title: string;
  startDate?: string | null;
  endDate?: string | null;
}

export interface UserGoal extends UserGoalPayload {
  id: number;
  isIgnored?: boolean;
}

export interface CreateStudyPlanPayload {
  subjectId?: number;
  lessonId?: number;
  date: string;
  title: string;
  durationInMinutes: number;
  goalCategoryId?: number | null;
  priority?: number;
  status?: number;
  userNotes?: string[];
  // false: the task (and its sessions) is left out of performance and the
  // weekly leaderboard. Left out or null = counts (create) / unchanged (PUT).
  countsInPerformance?: boolean | null;
}

export interface CreatedStudyPlan extends CreateStudyPlanPayload {
  id?: number;
  // The backend auto-generates sessions for a new plan and returns them.
  studySessions?: StudySessionDto[];
}

// The `status` carried by a study session — the backend's Statuses enum.
// 3 (Missed) is a session the backend ended because the app was closed or
// crashed while it ran; the user confirms it (PUT /{id}/confirm-completed)
// or deletes it. 4 is a session the user logged after the fact
// (POST /manually-completed-session): finished work, but never run on the
// app's clock, so it can't be started, paused or ended. There is no paused
// status: /pause closes the worked part and opens a new session for the rest.
export const StudySessionStatus = {
  Upcoming: 0,
  InProgress: 1,
  Completed: 2,
  Missed: 3,
  ManuallyCompleted: 4,
} as const;
export type StudySessionStatus = (typeof StudySessionStatus)[keyof typeof StudySessionStatus];

export interface StudySessionDto {
  id: number;
  userID: string;
  studyPlanId: number;
  lessonID: number;
  description: string;
  goalCategoryId: number;
  durationInMinutes: number;
  startTime: string;
  endTime: string;
  status: number;
  // 1-based position of the session within its study plan — the order
  // the execution board lists a task's sessions in.
  orderInPlan?: number;
  // The break that follows this session: started by PUT /{id}/break-start
  // (breakStartTime), finished by PUT /{id}/break-end (breakEndTime, and
  // isBreakCompleted turns true).
  isBreakCompleted?: boolean;
  // The student declined the extra minutes after this session.
  ignoreAdditionalTime?: boolean;
  breakStartTime?: string | null;
  breakEndTime?: string | null;
  notes: string[];
}

// GET /study-session/active — everything needed to resume the timer after
// the app or browser was closed. The seconds are computed on the server from
// its own start stamps, so they're right whatever the device clock says.
export interface ActiveStudySessionDto {
  // true: the session has ended and the break after it is running.
  isOnBreak: boolean;
  session: StudySessionDto;
  serverTimeUtc: string;
  elapsedSeconds: number | null; // the session's, while it runs
  remainingSeconds: number | null;
  breakElapsedSeconds: number | null; // while on a break
}

// GET /study-session/additional-time (200): count up from additionalSeconds,
// and stop showing after secondsUntilIgnored more seconds (2 hours after
// endTime).
export interface AdditionalTimeDto {
  sessionId: number;
  endTime: string; // UTC; a missed session's planned end
  serverTimeUtc: string;
  additionalSeconds: number;
  secondsUntilIgnored: number;
}

export interface CreateStudySessionPayload {
  studyPlanId?: number;
  date: string;
  description?: string;
  durationInMinutes?: number;
  goalCategoryId?: number;
}

// A session the user studied outside the app and wants on the record. It is
// stored as ManuallyCompleted and, per the endpoint's own docs, consumes the
// plan's remaining time — there's no date, only when it was finished.
export interface CreateCompletedSessionPayload {
  studyPlanId?: number;
  durationInMinutes: number;
  completedAt?: string;
  description?: string;
  goalCategoryId?: number;
}

export interface UpdateStudySessionPayload {
  studyPlanId?: number;
  description?: string;
  goalCategoryId?: number;
  durationInMinutes?: number;
  // The backend types this as a free-form string rather than the numeric
  // Statuses enum it returns — we leave it unset until we know the accepted
  // values, and let /start, /end and /pause own the status transitions.
  status?: string;
  notes?: string[];
}

// One item the AI planner should place somewhere in next week. Mirrors the
// backend's ToBePlannedPlanDto — no date: the AI picks it.
export interface ToBePlannedPlanPayload {
  subjectId?: number;
  lessonId?: number;
  userNotes?: string[];
  title: string;
  durationInMinutes: number;
  goalCategoryId: number | null;
  importance?: string;
  countsInPerformance?: boolean;
  // Days to spread the goal over (1–7, default 1): the server plans
  // "Part i of N" on consecutive days, one part a day.
  splitDays?: number;
}

export interface StudyPlanItem extends CreateStudyPlanPayload {
  id: number;
  userId: string;
  toBePlanned: number;
  priority: number;
  status: number;
  systemNotes: string[];
  userNotes: string[];
  studySessions: StudySessionDto[];
}

// Query enums for GET /study-plan/filter (see Swagger).
export const StudyPlanDuration = {
  All: 0,
  Day: 1,
  Week: 2,
  NextWeek: 3,
  Month: 4,
  CustomRange: 5,
} as const;
export type StudyPlanDuration = (typeof StudyPlanDuration)[keyof typeof StudyPlanDuration];

// NOTE: this is the *filter* enum and is NOT the same numbering as the
// `status` field on a returned study plan — see StudyPlanItemStatus.
export const StudyPlanStatus = {
  All: 0,
  Completed: 1,
  Missed: 2,
  Upcoming: 3,
  InProgress: 4,
} as const;
export type StudyPlanStatus = (typeof StudyPlanStatus)[keyof typeof StudyPlanStatus];

// The `status` carried by a StudyPlanItem, and what PUT /study-plan/{id}
// expects when the user toggles a task done/undone.
export const StudyPlanItemStatus = {
  Upcoming: 0,
  InProgress: 1,
  Completed: 2,
  // → 3 = Missed on the server (4 is ManuallyCompleted)
  Missed: 3,
} as const;
export type StudyPlanItemStatus = (typeof StudyPlanItemStatus)[keyof typeof StudyPlanItemStatus];

export interface StudyPlanFilterParams {
  duration?: StudyPlanDuration;
  status?: StudyPlanStatus;
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export interface StudyPlanFilterResponse {
  items: StudyPlanItem[];
  total: number;
}

// GET /study-plan/user-performance-by-range — one entry per calendar day
// (date: yyyy-MM-dd), plus the range totals.
export interface UserPerformanceDay {
  date: string;
  completedPlansCount: number;
  completedSessionsCount: number;
  productiveMinutes: number;
}

export interface UserPerformanceRange {
  startDate: string;
  endDate: string;
  days: UserPerformanceDay[] | null;
  totalCompletedPlansCount: number;
  totalCompletedSessionsCount: number;
  totalProductiveMinutes: number;
  activeDaysCount: number;
}

interface ApiEnvelope<T> {
  data: T;
}

const unwrap = <T>(response: T | ApiEnvelope<T>): T =>
  response && typeof response === "object" && "data" in response
    ? (response as ApiEnvelope<T>).data
    : response;

// Country, stage and grade of a student's own subject come from their
// profile, so the name is all the create/update endpoints take.
export interface CustomSubjectPayload {
  name: string;
}

export const subjectsService = {
  // Not the full catalogue: the signed-in user's curriculum subjects (their
  // country, stage and grade) plus the ones they created, each flagged with
  // isMine — what every picker in the app is actually offering.
  async getForUser(): Promise<getSubjectsResponse> {
    const { data } = await axiosInstance.get<
      getSubjectsResponse | ApiEnvelope<getSubjectsResponse>
    >(API_ROUTES.SUBJECTS.USER_SUBJECTS);

    const subjects = unwrap(data);
    return Array.isArray(subjects) ? subjects : [];
  },

  async createCustom(payload: CustomSubjectPayload): Promise<Subject> {
    const { data } = await axiosInstance.post<Subject | ApiEnvelope<Subject>>(
      API_ROUTES.SUBJECTS.CUSTOMIZED,
      payload,
    );

    return unwrap(data);
  },

  async updateCustom(id: number, payload: CustomSubjectPayload): Promise<Subject> {
    const { data } = await axiosInstance.put<Subject | ApiEnvelope<Subject>>(
      API_ROUTES.SUBJECTS.CUSTOMIZED_BY_ID(id),
      payload,
    );

    return unwrap(data);
  },

  // Soft delete on the backend — the subject (and the student's lessons
  // under it) disappear from the list, but plans and sessions pointing at
  // them keep working.
  async removeCustom(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.SUBJECTS.CUSTOMIZED_BY_ID(id));
  },
}

export const userGoalsService = {
  async getAll(): Promise<UserGoal[]> {
    const { data } = await axiosInstance.get<
      UserGoal[] | ApiEnvelope<UserGoal[]> | { items: UserGoal[] }
    >(API_ROUTES.USERS.GOALS);

    // Swagger documents no response schema for this endpoint, so accept a
    // bare array, a `data` envelope, or an `items` list.
    const unwrapped = unwrap(data as UserGoal[] | ApiEnvelope<UserGoal[]>);
    if (Array.isArray(unwrapped)) return unwrapped;
    const items = (unwrapped as unknown as { items?: UserGoal[] })?.items;
    return Array.isArray(items) ? items : [];
  },

  async create(payload: UserGoalPayload): Promise<UserGoal> {
    const { data } = await axiosInstance.post<UserGoal | ApiEnvelope<UserGoal>>(
      API_ROUTES.USERS.GOALS,
      payload,
    );

    return unwrap(data);
  },

  async update(id: number, payload: Partial<UserGoalPayload>): Promise<UserGoal> {
    const { data } = await axiosInstance.put<UserGoal | ApiEnvelope<UserGoal>>(
      API_ROUTES.USERS.GOAL(id),
      payload,
    );

    return unwrap(data);
  },

  async remove(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.USERS.GOAL(id));
  },
};

// GET /validate-courses-schedule — which of the user's curriculum subjects
// still have no lesson times on their weekly schedule.
export interface CoursesScheduleValidation {
  isComplete: boolean;
  totalSubjects: number;
  scheduledSubjectsCount: number;
  // System subjects of the student's grade with no class times yet (the
  // student's own subjects never appear here).
  missingSubjects: { subjectID: number; name: string }[];
}

export const courseSchedulesService = {
  // A user with no subjects at all comes back as complete (nothing is
  // missing), which is what the endpoint reports too.
  async validate(): Promise<CoursesScheduleValidation> {
    const { data } = await axiosInstance.get<
      CoursesScheduleValidation | ApiEnvelope<CoursesScheduleValidation>
    >(API_ROUTES.COURSE_SCHEDULES.VALIDATE);

    const result = unwrap(data);
    return {
      isComplete: result?.isComplete ?? false,
      totalSubjects: result?.totalSubjects ?? 0,
      scheduledSubjectsCount: result?.scheduledSubjectsCount ?? 0,
      missingSubjects: result?.missingSubjects ?? [],
    };
  },

  async getAll(): Promise<CourseSchedule[]> {
    const { data } = await axiosInstance.get<
      CourseSchedule[] | ApiEnvelope<CourseSchedule[]>
    >(API_ROUTES.COURSE_SCHEDULES.GET_ALL);

    return unwrap(data) ?? [];
  },

  async create(payload: CourseSchedulePayload): Promise<CourseSchedule> {
    const { data } = await axiosInstance.post<
      CourseSchedule | ApiEnvelope<CourseSchedule>
    >(API_ROUTES.COURSE_SCHEDULES.POST, payload);

    return unwrap(data);
  },

  async update(
    id: number,
    payload: CourseSchedulePayload,
  ): Promise<CourseSchedule> {
    const { data } = await axiosInstance.put<
      CourseSchedule | ApiEnvelope<CourseSchedule>
    >(API_ROUTES.COURSE_SCHEDULES.UPDATE(id), payload);

    return unwrap(data);
  },

  async remove(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.COURSE_SCHEDULES.DELETE(id));
  },
};

export const busyTimesService = {
  async getRepeated(): Promise<{ courses: BusyTime[]; tasks: BusyTime[] }> {
    const { data } = await axiosInstance.get<
      { courses: BusyTime[]; tasks: BusyTime[] } | ApiEnvelope<{ courses: BusyTime[]; tasks: BusyTime[] }>
    >(API_ROUTES.BUSY_TIMES.GET_REPEATED);

    return unwrap(data) ?? { courses: [], tasks: [] };
  },

  async create(payload: BusyTimePayload): Promise<BusyTime> {
    const { data } = await axiosInstance.post<BusyTime | ApiEnvelope<BusyTime>>(
      API_ROUTES.BUSY_TIMES.POST,
      payload,
    );

    return unwrap(data);
  },

  async update(id: number, payload: BusyTimePayload): Promise<BusyTime> {
    const { data } = await axiosInstance.put<BusyTime | ApiEnvelope<BusyTime>>(
      API_ROUTES.BUSY_TIMES.UPDATE(id),
      payload,
    );

    return unwrap(data);
  },

  async remove(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.BUSY_TIMES.DELETE(id));
  },
};

export const studyPlansService = {
  async filter(params: StudyPlanFilterParams): Promise<StudyPlanFilterResponse> {
    const { data } = await axiosInstance.get<StudyPlanFilterResponse | ApiEnvelope<StudyPlanFilterResponse>>(
      API_ROUTES.STUDY_PLANS.FILTER,
      { params },
    );

    return unwrap(data) ?? { items: [], total: 0 };
  },

  // GET /study-plan/user-performance: today's completed plans, completed
  // sessions and their minutes. Available on every plan.
  async performanceToday(): Promise<UserPerformanceDay> {
    const { data } = await axiosInstance.get<UserPerformanceDay | ApiEnvelope<UserPerformanceDay>>(
      API_ROUTES.STUDY_PLANS.PERFORMANCE_TODAY,
    );
    return unwrap(data);
  },

  // A plan feature (PerformanceRange): 403 not_in_plan when the plan has it off.
  async performanceByRange(startDate: string, endDate: string): Promise<UserPerformanceRange> {
    const { data } = await axiosInstance.get<UserPerformanceRange | ApiEnvelope<UserPerformanceRange>>(
      API_ROUTES.STUDY_PLANS.PERFORMANCE_BY_RANGE,
      { params: { startDate, endDate } },
    );

    return unwrap(data);
  },

  async create(payload: CreateStudyPlanPayload): Promise<CreatedStudyPlan> {
    const { data } = await axiosInstance.post<
      CreatedStudyPlan | ApiEnvelope<CreatedStudyPlan>
    >(API_ROUTES.STUDY_PLANS.CREATE, payload);

    return unwrap(data);
  },

  async update(
    id: number,
    payload: Partial<CreateStudyPlanPayload>,
  ): Promise<StudyPlanItem> {
    const { data } = await axiosInstance.put<
      StudyPlanItem | ApiEnvelope<StudyPlanItem>
    >(API_ROUTES.STUDY_PLANS.UPDATE(id), payload);

    return unwrap(data);
  },

  async remove(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.STUDY_PLANS.DELETE(id));
  },

  // Flips the plan between completed and not — no body, the backend decides
  // the new status (and may later trim unfinished sessions on completion).
  async toggleStatus(id: number): Promise<void> {
    await axiosInstance.put(API_ROUTES.STUDY_PLANS.TOGGLE_STATUS(id));
  },
};

// POST /api/ai/plan-with-ai — the AI's summary (Markdown: a short
// paragraph, then up to 3 "- " bullets; it never names days), the week it
// planned, and the tasks it created there.
export interface AiPlanResult {
  brief?: string | null;
  weekStart?: string | null;
  weekEnd?: string | null;
  planList?: { items: StudyPlanItem[]; total: number } | null;
}

export const aiService = {
  async planWithAi(items: ToBePlannedPlanPayload[]): Promise<AiPlanResult | null> {
    const { data } = await axiosInstance.post<AiPlanResult | ApiEnvelope<AiPlanResult>>(API_ROUTES.AI.PLAN_WITH_AI, items);
    return unwrap(data) ?? null;
  },
};

export const studySessionsService = {
  async create(payload: CreateStudySessionPayload): Promise<StudySessionDto> {
    const { data } = await axiosInstance.post<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.CREATE, payload);

    return unwrap(data);
  },

  // One session on its own — used to check whether the session a restored
  // clock is timing is actually still running on the server.
  // null when nothing is running (204, no body).
  async getActive(): Promise<ActiveStudySessionDto | null> {
    const response = await axiosInstance.get<
      ActiveStudySessionDto | ApiEnvelope<ActiveStudySessionDto> | ""
    >(API_ROUTES.STUDY_SESSIONS.ACTIVE);
    if (response.status === 204 || !response.data) return null;
    const active = unwrap(response.data as ActiveStudySessionDto | ApiEnvelope<ActiveStudySessionDto>);
    return active?.session ? active : null;
  },

  async getById(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.get<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.GET_BY_ID(id));

    return unwrap(data);
  },

  async update(
    id: number,
    payload: UpdateStudySessionPayload,
  ): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.UPDATE(id), payload);

    return unwrap(data);
  },

  async remove(id: number): Promise<void> {
    await axiosInstance.delete(API_ROUTES.STUDY_SESSIONS.DELETE(id));
  },

  // /start, /end and /pause take no body — the id in the path is the whole
  // request, and each one answers with the session in its new state.
  async start(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.START(id));

    return unwrap(data);
  },

  async end(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.END(id));

    return unwrap(data);
  },

  async pause(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.PAUSE(id));

    return unwrap(data);
  },

  // Records work the user did outside the app. Swagger documents no
  // response body, so callers refetch the board.
  async createCompleted(payload: CreateCompletedSessionPayload): Promise<void> {
    await axiosInstance.post(API_ROUTES.STUDY_SESSIONS.MANUALLY_COMPLETED, payload);
  },

  // Keeps a Missed session (the app was closed while it ran) as finished
  // work. No body.
  async confirmCompleted(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.CONFIRM_COMPLETED(id));

    return unwrap(data);
  },

  // The break that follows a session: /break-start stamps breakStartTime,
  // /break-end stamps breakEndTime and marks it taken (isBreakCompleted).
  // Neither takes a body.
  async breakStart(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.BREAK_START(id));

    return unwrap(data);
  },

  async breakEnd(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.BREAK_END(id));

    return unwrap(data);
  },

  // Credits extra minutes the user kept working after the session's timer
  // ran out; the backend adds them to the session's finished time.
  // GET /study-session/additional-time — the server decides whether the
  // extra-minutes timer shows (null on 204: a session or break is running,
  // the minutes were added or ignored, or 2 hours have passed).
  async getAdditionalTime(): Promise<AdditionalTimeDto | null> {
    const response = await axiosInstance.get<AdditionalTimeDto | ApiEnvelope<AdditionalTimeDto> | "">(
      API_ROUTES.STUDY_SESSIONS.ADDITIONAL_TIME,
    );
    if (response.status === 204 || !response.data) return null;
    const body = unwrap(response.data as AdditionalTimeDto | ApiEnvelope<AdditionalTimeDto>);
    return body?.sessionId ? body : null;
  },

  // The student declined the extra minutes; the timer never shows again for
  // that session. No body.
  async ignoreAdditionalTime(id: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.IGNORE_ADDITIONAL_TIME(id));

    return unwrap(data);
  },

  // Adding the minutes also switches the extra-minutes timer off; the server
  // accepts at most the minutes that really passed.
  async addTime(id: number, minutesToAdd: number): Promise<StudySessionDto> {
    const { data } = await axiosInstance.put<
      StudySessionDto | ApiEnvelope<StudySessionDto>
    >(API_ROUTES.STUDY_SESSIONS.ADD_TIME(id), { minutesToAdd });

    return unwrap(data);
  },
};