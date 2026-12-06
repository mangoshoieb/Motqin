"use client";

import { useCurrentUser } from "@/app/hooks/useCurrentUser";
import {
  useAchievementLeaders,
  useReferralLeaders,
  useStreakLeaders,
} from "@/app/hooks/useCompetitions";
import { formatDays, LEADERBOARD_SIZE } from "@/app/constants/competition.constants";
import { educationalStageLabel, gradeLevelLabel } from "@/app/constants/user.constants";
import { formatMinutes } from "@/app/lib/duration";
import { LeaderboardStudent } from "@/app/types/competition.types";
import { Leaderboard } from "./Leaderboard";
import { localeFor, tx } from "@/app/lib/i18n";
import { useI18n } from "@/app/hooks/useI18n";

// The fields every board's row shares, formatted.
const studentView = (student: LeaderboardStudent) => ({
  userId: student.userId,
  rank: student.rank,
  fullName: student.fullName,
  photoUrl: student.profilePictureUrl,
  subtitle: `${gradeLevelLabel(student.gradeLevel)} · ${educationalStageLabel(student.educationalStage)}`,
});

const notRanked = () => tx(`لست ضمن أول ${LEADERBOARD_SIZE} بعد`, `You're not in the top ${LEADERBOARD_SIZE} yet`);

// The boards list students only, so admins, teachers and parents never get a
// row. Users whose roles aren't known yet get the usual text.
const notRankedFor = (user: { role?: string | null; roles?: string[] } | null | undefined) => {
  const roles = [...(user?.roles ?? []), ...(user?.role ? [user.role] : [])];
  return roles.length > 0 && !roles.includes("Student") ? tx("المسابقات للمتعلمين فقط", "Competitions are for learners only") : notRanked();
};

// مسابقة الاستمرارية — consecutive days logged in (GET /competition/streak/{n}).
export const StreakBoard = () => {
  const { t } = useI18n();
  const { data: user } = useCurrentUser();
  const { data, isLoading, isError, refetch } = useStreakLeaders();

  return (
    <Leaderboard
      icon="🔥"
      title={t("مسابقة الاستمرارية", "Streak competition")}
      description={t("الترتيب حسب عدد الأيام المتتالية التي سجّلت فيها دخولك — لا تكسر السلسلة!", "Ranked by how many days in a row you signed in — don't break the chain!")}
      rows={data?.filter((leader) => leader.currentStreak > 0).map((leader) => ({
        ...studentView(leader),
        value: String(leader.currentStreak),
        valueUnit: t("يوم", "days"),
        // The longest streak can lag behind the current one server-side.
        details: [t(`أطول سلسلة: ${formatDays(Math.max(leader.longestStreak, leader.currentStreak))}`, `Longest streak: ${formatDays(Math.max(leader.longestStreak, leader.currentStreak))}`)],
      }))}
      isLoading={isLoading}
      isError={isError}
      onRetry={() => void refetch()}
      currentUserId={user?.id}
      emptyText={t("لا توجد سلاسل بعد — سجّل دخولك يوميًا لتظهر هنا", "No streaks yet — sign in daily to show up here")}
      notRankedText={notRankedFor(user)}
    />
  );
};

// مسابقة المشاركة — friends who joined with the student's invite code
// (GET /competition/referral/{n}).
export const ReferralBoard = () => {
  const { t } = useI18n();
  const { data: user } = useCurrentUser();
  const { data, isLoading, isError, refetch } = useReferralLeaders();

  return (
    <Leaderboard
      icon="🤝"
      title={t("مسابقة المشاركة", "Referral competition")}
      description={t("الترتيب حسب عدد الأصدقاء الذين انضموا بكود دعوتك — شارك رابطك من الأعلى.", "Ranked by how many friends joined with your invite code — share your link above.")}
      // Nobody who hasn't invited anyone yet — a podium of zeros says nothing.
      rows={data?.filter((leader) => leader.invitedCount > 0).map((leader) => ({
        ...studentView(leader),
        value: String(leader.invitedCount),
        valueUnit: t("صديق انضم", "friends joined"),
      }))}
      isLoading={isLoading}
      isError={isError}
      onRetry={() => void refetch()}
      currentUserId={user?.id}
      emptyText={t("لم ينضم أحد بدعوة بعد — كن أول من يدعو أصدقاءه", "Nobody has joined by invitation yet — be the first to invite friends")}
      notRankedText={notRankedFor(user)}
    />
  );
};

// Hours with one decimal from an hour up, minutes below that.
const studyTime = (minutes: number) =>
  minutes >= 60
    ? { value: String(Math.round((minutes / 60) * 10) / 10), unit: tx("ساعة مذاكرة", "study hours") }
    : { value: String(minutes), unit: tx("دقيقة مذاكرة", "study minutes") };

// weekEnd is the next week's first midnight (exclusive), so the last day
// shown is the one before it. The bounds are UTC midnights, so they're read
// in UTC — local time would push the end into the next day east of Greenwich.
const weekDay = (value: string, exclusiveEnd = false) =>
  new Date(new Date(value).getTime() - (exclusiveEnd ? 1 : 0)).toLocaleDateString(localeFor("ar-EG-u-nu-latn"), {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

// مسابقة الإنجاز — minutes studied this week (GET /competition/achievement/{n}).
export const AchievementBoard = () => {
  const { t } = useI18n();
  const { data: user } = useCurrentUser();
  const { data, isLoading, isError, refetch } = useAchievementLeaders();
  const week = data?.[0];

  return (
    <Leaderboard
      icon="📚"
      title={t("مسابقة الإنجاز", "Achievement competition")}
      description={t("الترتيب حسب وقت المذاكرة الفعلي هذا الأسبوع — يبدأ العدّ من جديد كل أسبوع. الجلسات المسجّلة يدويًا لا تُحتسب في المسابقة.", "Ranked by real study time this week — the count restarts every week. Manually logged sessions don't count.")}
      extra={
        week && (
          <p className="mt-1.5 inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {t("الأسبوع:", "Week:")} {weekDay(week.weekStart)} – {weekDay(week.weekEnd, true)}
          </p>
        )
      }
      rows={data?.filter((leader) => leader.totalMinutes > 0).map((leader) => {
        const time = studyTime(leader.totalMinutes);
        return {
          ...studentView(leader),
          value: time.value,
          valueUnit: time.unit,
          details: [
            t(`${leader.sessionsCount} جلسة`, `${leader.sessionsCount} sessions`),
            t(`${formatDays(leader.daysStudied)} مذاكرة`, `${formatDays(leader.daysStudied)} studied`),
            t(`أطول جلسة: ${formatMinutes(leader.longestSessionMinutes)}`, `Longest session: ${formatMinutes(leader.longestSessionMinutes)}`),
          ],
        };
      })}
      isLoading={isLoading}
      isError={isError}
      onRetry={() => void refetch()}
      currentUserId={user?.id}
      emptyText={t("لم يذاكر أحد هذا الأسبوع بعد — ابدأ جلسة لتتصدر", "Nobody has studied this week yet — start a session to take the lead")}
      notRankedText={notRankedFor(user)}
    />
  );
};
