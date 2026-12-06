import {
  AchievementCategory,
  ChallengeMetric,
  ChallengeRewardKind,
  LeagueTier,
  PointSource,
} from "../types/competition.types";
import { tx, isEnglish } from "@/app/lib/i18n";

// The live Competition controller: the student's invite, and the three
// leaderboards (top n, n clamped to 1..100 server-side). Only my-invite needs
// a token.
export const COMPETITION_LIVE_ROUTES = {
  MY_INVITE: "/competition/my-invite",
  STREAK_TOP: (n: number) => `/competition/streak/${n}`,
  REFERRAL_TOP: (n: number) => `/competition/referral/${n}`,
  ACHIEVEMENT_TOP: (n: number) => `/competition/achievement/${n}`,
};

// How many students each leaderboard tab asks for.
export const LEADERBOARD_SIZE = 50;

// Expected paths for the parts not built on the backend yet (the league
// card, challenges, achievements), so nothing calls these. Kept here so wiring the real endpoints later is a
// matter of pointing the hooks' queryFn at a service that uses them.
export const COMPETITION_API_ROUTES = {
  MY_CARD: "/competitions/my-card",
  MY_LEAGUE: "/competitions/league",
  CHALLENGES: "/competitions",
  CHALLENGE_BY_ID: (id: number) => `/competitions/${id}`,
  JOIN_CHALLENGE: (id: number) => `/competitions/${id}/entries`,
  CHALLENGE_LEADERBOARD: (id: number) => `/competitions/${id}/entries`,
  ACHIEVEMENTS: "/competitions/achievements",
};

// ---------------------------------------------------------------------------
// Points engine — the single source of truth for what studying is worth.
// Every rule below reads off a signal the app already produces (DayOutputs:
// tasksCompleted, totalStudyMinutes, totalSessions, quizAccuracy), so points
// can only be earned by actually studying.
// ---------------------------------------------------------------------------

export const POINT_RULES = {
  PER_TASK: 15,
  PER_FOCUS_BLOCK: 10,
  FOCUS_BLOCK_MINUTES: 25,
  QUIZ_ACCURACY_MULTIPLIER: 30, // accuracy (0..1) × 30 → max 30 per quiz
  FULL_DAY_BONUS: 40, // every task on a day completed
  STREAK_BONUS_PER_DAY: 5, // capped, see STREAK_BONUS_CAP_DAYS
  STREAK_BONUS_CAP_DAYS: 10,
} as const;

// Shown in the "كيف أحسب نقاطي؟" panel, in display order.
export const POINT_SOURCE_LABELS: Record<
  PointSource,
  { label: string; rule: string; icon: string }
> = {
  tasks: {
    get label() { return tx("مهام المخطط", "Planner tasks"); },
    get rule() {
      return tx(`${POINT_RULES.PER_TASK} نقاط لكل مهمة منجزة`, `${POINT_RULES.PER_TASK} points per finished task`);
    },
    icon: "✅",
  },
  focus: {
    get label() { return tx("دقائق التركيز", "Focus minutes"); },
    get rule() {
      return tx(
        `${POINT_RULES.PER_FOCUS_BLOCK} نقاط لكل ${POINT_RULES.FOCUS_BLOCK_MINUTES} دقيقة تركيز`,
        `${POINT_RULES.PER_FOCUS_BLOCK} points per ${POINT_RULES.FOCUS_BLOCK_MINUTES} focused minutes`,
      );
    },
    icon: "⏱️",
  },
  quiz: {
    get label() { return tx("دقة الاختبارات", "Quiz accuracy"); },
    get rule() {
      return tx(
        `حتى ${POINT_RULES.QUIZ_ACCURACY_MULTIPLIER} نقطة حسب نسبة الإجابات الصحيحة`,
        `Up to ${POINT_RULES.QUIZ_ACCURACY_MULTIPLIER} points by your share of correct answers`,
      );
    },
    icon: "🎯",
  },
  fullDay: {
    get label() { return tx("يوم مكتمل", "Full day"); },
    get rule() {
      return tx(`${POINT_RULES.FULL_DAY_BONUS} نقطة عند إنهاء كل مهام اليوم`, `${POINT_RULES.FULL_DAY_BONUS} points for finishing every task of the day`);
    },
    icon: "🌟",
  },
  streak: {
    get label() { return tx("السلسلة", "Streak"); },
    get rule() {
      return tx(
        `${POINT_RULES.STREAK_BONUS_PER_DAY} نقاط لكل يوم متتالٍ (بحد أقصى ${POINT_RULES.STREAK_BONUS_CAP_DAYS} أيام)`,
        `${POINT_RULES.STREAK_BONUS_PER_DAY} points per day in a row (up to ${POINT_RULES.STREAK_BONUS_CAP_DAYS} days)`,
      );
    },
    icon: "🔥",
  },
};

// ---------------------------------------------------------------------------
// League tiers, lowest → highest. Order matters: TIER_ORDER drives promotion
// and relegation, and the lowest tier never relegates (nobody gets pushed out
// of the bottom — a bad week should cost rank, not push a student off the map).
// ---------------------------------------------------------------------------

export const TIER_ORDER: LeagueTier[] = [
  "bronze",
  "silver",
  "gold",
  "platinum",
  "diamond",
];

export const TIER_META: Record<
  LeagueTier,
  { label: string; icon: string; accent: string; ring: string; glow: string }
> = {
  bronze: {
    get label() { return tx("برونزي", "Bronze"); },
    icon: "🥉",
    accent: "text-amber-700 dark:text-amber-500",
    ring: "from-amber-600/80 dark:from-amber-800/80 to-amber-800/80",
    glow: "shadow-amber-700/20",
  },
  silver: {
    get label() { return tx("فضي", "Silver"); },
    icon: "🥈",
    accent: "text-zinc-500 dark:text-zinc-300",
    ring: "from-zinc-400/80 to-zinc-600/80",
    glow: "shadow-zinc-500/20",
  },
  gold: {
    get label() { return tx("ذهبي", "Gold"); },
    icon: "🥇",
    accent: "text-yellow-600 dark:text-yellow-400",
    ring: "from-yellow-400/80 dark:from-yellow-600/80 to-amber-600/80 dark:to-amber-800/80",
    glow: "shadow-yellow-500/25",
  },
  platinum: {
    get label() { return tx("بلاتيني", "Platinum"); },
    icon: "💠",
    accent: "text-sky-600 dark:text-sky-400",
    ring: "from-sky-400/80 dark:from-sky-600/80 to-cyan-600/80 dark:to-cyan-800/80",
    glow: "shadow-sky-500/25",
  },
  diamond: {
    get label() { return tx("ألماسي", "Diamond"); },
    icon: "💎",
    accent: "text-violet-600 dark:text-violet-400",
    ring: "from-violet-400/80 dark:from-violet-600/80 to-fuchsia-600/80 dark:to-fuchsia-800/80",
    glow: "shadow-violet-500/25",
  },
};

export const nextTier = (tier: LeagueTier): LeagueTier | null => {
  const i = TIER_ORDER.indexOf(tier);
  return i >= 0 && i < TIER_ORDER.length - 1 ? TIER_ORDER[i + 1] : null;
};

export const previousTier = (tier: LeagueTier): LeagueTier | null => {
  const i = TIER_ORDER.indexOf(tier);
  return i > 0 ? TIER_ORDER[i - 1] : null;
};

// How many rows above and below the student are shown before the board
// collapses. Showing "#847 of 12,000" is the fastest way to make someone quit;
// a student only ever needs to see who they can realistically catch.
export const LEAGUE_VISIBLE_NEIGHBOURS = 4;

// ---------------------------------------------------------------------------
// Challenges
// ---------------------------------------------------------------------------

export const CHALLENGE_METRIC_META: Record<
  ChallengeMetric,
  { label: string; unit: string; icon: string }
> = {
  quiz: {
    get label() { return tx("دقة الاختبارات", "Quiz accuracy"); },
    get unit() { return tx("نقطة", "points"); },
    icon: "🎯",
  },
  studyHours: {
    get label() { return tx("ساعات المذاكرة", "Study hours"); },
    get unit() { return tx("ساعة", "hours"); },
    icon: "⏱️",
  },
  tasks: {
    get label() { return tx("المهام المنجزة", "Tasks done"); },
    get unit() { return tx("مهمة", "tasks"); },
    icon: "✅",
  },
};

export const REWARD_META: Record<
  ChallengeRewardKind,
  { icon: string; className: string }
> = {
  badge: {
    icon: "🏅",
    className:
      "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300",
  },
  subscription: {
    icon: "🎁",
    className:
      "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  },
  cash: {
    icon: "💰",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
};

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  get discipline() { return tx("الانضباط", "Discipline"); },
  get focus() { return tx("التركيز", "Focus"); },
  get mastery() { return tx("الإتقان", "Mastery"); },
  get social() { return tx("المشاركة", "Sharing"); },
};

// ---------------------------------------------------------------------------
// Formatting helpers — shared so the league board, the rank card and the
// challenge cards all phrase time and numbers identically.
// ---------------------------------------------------------------------------

// Latin digits with thousands separators, matching the numerals used
// everywhere else in the app (the planner, the execution board, the pricing
// pages). Arabic-Indic digits here would leave the UI mixing ٧٠ and 5 in the
// same sentence, since plain interpolated numbers stay Latin.
export const formatPoints = (points: number) => points.toLocaleString("en-US");

// Arabic counts its nouns differently at 1, 2, 3–10 and 11+, so "7 يوم" is
// wrong where "7 أيام" is right. Used for both streaks and countdowns.
export const formatDays = (days: number) => {
  if (isEnglish()) return days === 1 ? "1 day" : `${days} days`;
  if (days === 1) return "يوم واحد"; // i18n-ok
  if (days === 2) return "يومان"; // i18n-ok
  if (days <= 10) return `${days} أيام`; // i18n-ok
  return `${days} يومًا`; // i18n-ok
};

// "صديق واحد" / "صديقان" / "5 أصدقاء" / "12 صديقًا" — Arabic count agreement.
export const formatFriends = (count: number) => {
  if (isEnglish()) return count === 1 ? "1 friend" : `${count} friends`;
  if (count === 1) return "صديق واحد"; // i18n-ok
  if (count === 2) return "صديقان"; // i18n-ok
  if (count >= 3 && count <= 10) return `${count} أصدقاء`; // i18n-ok
  return `${count} صديقًا`; // i18n-ok
};

// "3 أيام" / "12 ساعة" / "انتهت" — used for both the weekly reset and the
// challenge countdowns.
export const formatTimeLeft = (endsAt: string, now: Date = new Date()) => {
  const diffMs = new Date(endsAt).getTime() - now.getTime();
  if (diffMs <= 0) return tx("انتهت", "Ended");

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return tx("أقل من ساعة", "Under an hour");
  if (hours < 24) return tx(`${hours} ساعة`, `${hours} hours`);

  return formatDays(Math.floor(hours / 24));
};
