import {
  Achievement,
  Challenge,
  League,
  LeagueMember,
  LeagueZone,
  MyRankCard,
  PointsBreakdownEntry,
} from "@/app/types/competition.types";
import { tx } from "@/app/lib/i18n";

// Mock data — there is no CompetitionsController on the backend yet. Dates are
// computed relative to "now" rather than hardcoded so the countdowns stay
// believable however long this runs on mock data.

const daysFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

const daysAgo = (days: number) => daysFromNow(-days);

// Sunday-to-Sunday reset: hours until the coming Sunday, so the league
// countdown ticks down over the week like the real thing would.
const nextSundayReset = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  d.setHours(23, 59, 0, 0);
  return d.toISOString();
};

// The signed-in student's week, itemised. Every line traces back to a real
// DayOutputs signal (tasks / focus minutes / quiz accuracy) priced by
// POINT_RULES — so the total below is *derived*, never a magic number. Peers'
// scores are then set around it to land the student 6th of 30: outside the
// promotion zone but a closable gap away, which is the state worth designing
// the whole screen around.
const MY_BREAKDOWN: PointsBreakdownEntry[] = [
  { source: "tasks", points: 420, get detail() { return tx("28 مهمة منجزة", "28 tasks done"); } }, // 28 × 15
  { source: "focus", points: 550, get detail() { return tx("22 ساعة و55 دقيقة تركيز", "22 h 55 min of focus"); } }, // 55 × 10
  { source: "quiz", points: 510, get detail() { return tx("20 اختبارًا بدقة 85%", "20 quizzes at 85% accuracy"); } }, // 20 × (0.85 × 30)
  { source: "fullDay", points: 240, get detail() { return tx("6 أيام مكتملة", "6 full days"); } }, // 6 × 40
  { source: "streak", points: 35, get detail() { return tx("سلسلة 7 أيام", "7-day streak"); } }, // 7 × 5
];

const CURRENT_USER_POINTS = MY_BREAKDOWN.reduce((sum, e) => sum + e.points, 0);

// 29 peers + the current user. Points are shaped so the gaps near the
// promotion line are small (a realistic week of studying closes them) and grow
// toward the tail.
const PEERS: { name: string; avatar: string; points: number; streak: number }[] = [
  { name: "أحمد محمد", avatar: "🧑‍🎓", points: 2850, streak: 15 }, // i18n-ok (sample names)
  { name: "فاطمة علي", avatar: "👩‍🎓", points: 2720, streak: 12 }, // i18n-ok (sample names)
  { name: "محمد أحمد", avatar: "🧑‍💻", points: 2190, streak: 10 }, // i18n-ok (sample names)
  { name: "نور الهدى", avatar: "👩‍🔬", points: 1980, streak: 8 }, // i18n-ok (sample names)
  { name: "يوسف إبراهيم", avatar: "🧑‍🏫", points: 1825, streak: 6 }, // i18n-ok (sample names)
  // ← current user slots in here (1755), 70 points off promotion
  { name: "مريم حسن", avatar: "👩‍💼", points: 1695, streak: 9 }, // i18n-ok (sample names)
  { name: "عبد الرحمن سعيد", avatar: "🧑‍🎤", points: 1640, streak: 4 }, // i18n-ok (sample names)
  { name: "سارة خالد", avatar: "👩‍🎨", points: 1520, streak: 7 }, // i18n-ok (sample names)
  { name: "كريم عادل", avatar: "🧑‍🔧", points: 1475, streak: 3 }, // i18n-ok (sample names)
  { name: "هبة مصطفى", avatar: "👩‍⚕️", points: 1390, streak: 5 }, // i18n-ok (sample names)
  { name: "طارق فؤاد", avatar: "🧑‍🚀", points: 1280, streak: 2 }, // i18n-ok (sample names)
  { name: "ليلى عمرو", avatar: "👩‍🏫", points: 1205, streak: 6 }, // i18n-ok (sample names)
  { name: "زياد ماهر", avatar: "🧑‍⚖️", points: 1130, streak: 1 }, // i18n-ok (sample names)
  { name: "دينا وليد", avatar: "👩‍🔧", points: 1075, streak: 4 }, // i18n-ok (sample names)
  { name: "عمر ياسر", avatar: "🧑‍🌾", points: 980, streak: 3 }, // i18n-ok (sample names)
  { name: "جنى أشرف", avatar: "👩‍🚀", points: 920, streak: 2 }, // i18n-ok (sample names)
  { name: "حسام نبيل", avatar: "🧑‍🍳", points: 865, streak: 5 }, // i18n-ok (sample names)
  { name: "رنا سامي", avatar: "👩‍🎤", points: 790, streak: 1 }, // i18n-ok (sample names)
  { name: "مازن هشام", avatar: "🧑‍🔬", points: 720, streak: 2 }, // i18n-ok (sample names)
  { name: "آية جمال", avatar: "👩‍🌾", points: 655, streak: 3 }, // i18n-ok (sample names)
  { name: "شريف رأفت", avatar: "🧑‍💼", points: 580, streak: 1 }, // i18n-ok (sample names)
  { name: "ملك طارق", avatar: "👩‍💻", points: 505, streak: 2 }, // i18n-ok (sample names)
  { name: "أدهم صلاح", avatar: "🧑‍🎨", points: 430, streak: 1 }, // i18n-ok (sample names)
  { name: "تالا محمود", avatar: "👩‍⚖️", points: 365, streak: 1 }, // i18n-ok (sample names)
  { name: "سيف الدين", avatar: "🧑‍🏭", points: 290, streak: 0 }, // i18n-ok (sample names)
  { name: "لمى رامي", avatar: "👩‍🍳", points: 215, streak: 0 }, // i18n-ok (sample names)
  { name: "بلال منير", avatar: "🧑‍✈️", points: 160, streak: 0 }, // i18n-ok (sample names)
  { name: "روان تامر", avatar: "👩‍✈️", points: 95, streak: 0 }, // i18n-ok (sample names)
  { name: "خالد فتحي", avatar: "🧑‍🎓", points: 40, streak: 0 }, // i18n-ok (sample names)
];

const CURRENT_USER = {
  get name() { return tx("أنت", "You"); },
  avatar: "🎯",
  points: CURRENT_USER_POINTS,
  streak: 7,
};

const buildMembers = (): LeagueMember[] =>
  [...PEERS.map((p) => ({ ...p, isCurrentUser: false })), { ...CURRENT_USER, isCurrentUser: true }]
    .sort((a, b) => b.points - a.points)
    .map((m, i) => ({
      userId: m.isCurrentUser ? "me" : `peer-${i}`,
      // A getter, so "You" follows the language toggle.
      get displayName() { return m.name; },
      avatarEmoji: m.avatar,
      points: m.points,
      rank: i + 1,
      streakDays: m.streak,
      isCurrentUser: m.isCurrentUser,
    }));

export const myLeague: League = {
  leagueId: "league-gold-14",
  tier: "gold",
  get weekLabel() { return tx("الأسبوع الحالي", "This week"); },
  endsAt: nextSundayReset(),
  promoteCount: 5,
  relegateCount: 5,
  members: buildMembers(),
};

// Derived from the league above rather than restated, so rank, zone and the
// gap to the next place can never drift out of sync with the board the student
// is looking at.
const myMember = myLeague.members.find((m) => m.isCurrentUser)!;
const above = myLeague.members.find((m) => m.rank === myMember.rank - 1);

const zoneFor = (rank: number, league: League): LeagueZone => {
  if (rank <= league.promoteCount) return "promotion";
  if (rank > league.members.length - league.relegateCount) return "relegation";
  return "safe";
};

export const myRankCard: MyRankCard = {
  displayName: myMember.displayName,
  avatarEmoji: myMember.avatarEmoji,
  tier: myLeague.tier,
  weeklyPoints: myMember.points,
  rank: myMember.rank,
  previousRank: 9, // last week's finish — no league history to derive it from
  streakDays: myMember.streakDays,
  zone: zoneFor(myMember.rank, myLeague),
  pointsToNextRank: above ? above.points - myMember.points : null,
  privateMode: false,
  breakdown: MY_BREAKDOWN,
};

// Official competitions map onto Competition rows; duels are the same model
// with two participants. Rewards follow the agreed split — in-app rewards on
// the weekly stuff, cash reserved for the flagship monthly event.
export const challenges: Challenge[] = [
  {
    competitionId: 1,
    get title() { return tx("ماراثون الرياضيات الأسبوعي", "Weekly math marathon"); },
    get description() { return tx("أنهِ أكبر عدد من اختبارات الرياضيات بأعلى دقة خلال الأسبوع. الدقة تُحتسب قبل العدد.", "Finish as many math quizzes as you can at the highest accuracy this week. Accuracy counts before the number."); },
    startDate: daysAgo(2),
    endDate: daysFromNow(3),
    kind: "official",
    metric: "quiz",
    get subjectName() { return tx("الرياضيات", "Math"); },
    participants: 156,
    rewards: [
      { kind: "badge", get label() { return tx("شارة بطل الرياضيات", "Math champion badge"); } },
      { kind: "subscription", get label() { return tx("خصم 25% على التجديد", "25% off renewal"); } },
    ],
    status: "joined",
    myEntry: { entryId: 11, competitionId: 1, userId: "me", score: 640, rank: 12 },
  },
  {
    competitionId: 2,
    get title() { return tx("تحدي الانضباط", "Discipline challenge"); },
    get description() { return tx("أنجز كل مهام يومك سبعة أيام متتالية. لا يعتمد على مادة بعينها — الالتزام وحده هو المقياس.", "Finish all of your day's tasks seven days in a row. No single subject — commitment alone is the measure."); },
    startDate: daysAgo(1),
    endDate: daysFromNow(6),
    kind: "official",
    metric: "tasks",
    participants: 412,
    rewards: [
      { kind: "badge", get label() { return tx("شارة أسبوع بلا تأجيل", "No-postponing week badge"); } },
      { kind: "subscription", get label() { return tx("شهر مجاني", "One free month"); } },
    ],
    status: "open",
  },
  {
    competitionId: 3,
    get title() { return tx("بطولة متقن الشهرية", "Motqin monthly championship"); },
    get description() { return tx("البطولة الكبرى: مجموع نقاط الإتقان خلال الشهر كاملًا عبر كل المواد. تُعلن النتائج في آخر يوم من الشهر.", "The big championship: total mastery points over the whole month across all subjects. Results are announced on the last day of the month."); },
    startDate: daysAgo(5),
    endDate: daysFromNow(24),
    kind: "official",
    metric: "quiz",
    participants: 1284,
    rewards: [
      { kind: "cash", get label() { return tx("الجائزة الأولى 1000 جنيه", "First prize EGP 1000"); } },
      { kind: "badge", get label() { return tx("شارة بطل الشهر", "Champion of the month badge"); } },
    ],
    status: "open",
  },
  {
    competitionId: 4,
    get title() { return tx("سباق ساعات المذاكرة", "Study hours race"); },
    get description() { return tx("من يجمع أكبر عدد من ساعات التركيز الفعلية هذا الأسبوع؟ تُحتسب جلسات التركيز المكتملة فقط.", "Who collects the most real focus hours this week? Only completed focus sessions count."); },
    startDate: daysAgo(3),
    endDate: daysFromNow(4),
    kind: "official",
    metric: "studyHours",
    participants: 203,
    rewards: [{ kind: "badge", get label() { return tx("شارة ساعات الذهب", "Golden hours badge"); } }],
    status: "joined",
    myEntry: { entryId: 14, competitionId: 4, userId: "me", score: 19, rank: 7 },
  },
  {
    competitionId: 5,
    get title() { return tx("تحدٍ ثنائي: الكيمياء", "Duel: chemistry"); },
    get description() { return tx("تحدٍ مباشر على وحدة الأحماض والقواعد — الأعلى دقة يفوز.", "A head-to-head on the acids and bases unit — the most accurate wins."); },
    startDate: daysAgo(1),
    endDate: daysFromNow(2),
    kind: "duel",
    metric: "quiz",
    get subjectName() { return tx("الكيمياء", "Chemistry"); },
    participants: 2,
    rewards: [{ kind: "badge", get label() { return tx("شارة المبارز", "Duelist badge"); } }],
    status: "joined",
    myEntry: { entryId: 21, competitionId: 5, userId: "me", score: 340, rank: 1 },
    opponent: { displayName: "كريم عادل", avatarEmoji: "🧑‍🔧", score: 295 }, // i18n-ok
  },
  {
    competitionId: 6,
    get title() { return tx("تحدٍ ثنائي: مهام الأسبوع", "Duel: the week's tasks"); },
    get description() { return tx("من ينجز مهام مخططه الأسبوعي بالكامل أولًا؟", "Who finishes their whole weekly plan first?"); },
    startDate: daysAgo(4),
    endDate: daysAgo(1),
    kind: "duel",
    metric: "tasks",
    participants: 2,
    rewards: [{ kind: "badge", get label() { return tx("شارة المبارز", "Duelist badge"); } }],
    status: "ended",
    myEntry: { entryId: 22, competitionId: 6, userId: "me", score: 18, rank: 1 },
    opponent: { displayName: "مريم حسن", avatarEmoji: "👩‍💼", score: 15 }, // i18n-ok
  },
];

export const achievements: Achievement[] = [
  {
    id: "no-postpone-week",
    get title() { return tx("أسبوع بلا تأجيل", "A week without postponing"); },
    get description() { return tx("أنهِ كل مهام أسبوع كامل دون تأجيل أي مهمة.", "Finish every task of a full week without postponing any."); },
    category: "discipline",
    icon: "🗓️",
    unlockedAt: daysAgo(12),
    progress: 1,
    get progressLabel() { return tx("مكتملة", "Completed"); },
  },
  {
    id: "streak-30",
    get title() { return tx("سلسلة الثلاثين", "Thirty-day streak"); },
    get description() { return tx("ذاكر ٣٠ يومًا متتالية دون انقطاع.", "Study 30 days in a row without a break."); },
    category: "discipline",
    icon: "🔥",
    unlockedAt: null,
    progress: 7 / 30,
    get progressLabel() { return tx("7 / 30 يوم", "7 / 30 days"); },
  },
  {
    id: "focus-100h",
    get title() { return tx("مئة ساعة تركيز", "A hundred focus hours"); },
    get description() { return tx("اجمع ١٠٠ ساعة من جلسات التركيز المكتملة.", "Collect 100 hours of completed focus sessions."); },
    category: "focus",
    icon: "⏱️",
    unlockedAt: null,
    progress: 72 / 100,
    get progressLabel() { return tx("72 / 100 ساعة", "72 / 100 hours"); },
  },
  {
    id: "deep-session",
    get title() { return tx("جلسة عميقة", "Deep session"); },
    get description() { return tx("أكمل جلسة تركيز واحدة مدتها ٩٠ دقيقة دون توقف.", "Complete one 90-minute focus session without stopping."); },
    category: "focus",
    icon: "🧘",
    unlockedAt: daysAgo(4),
    progress: 1,
    get progressLabel() { return tx("مكتملة", "Completed"); },
  },
  {
    id: "accuracy-90",
    get title() { return tx("دقة التسعين", "Ninety accuracy"); },
    get description() { return tx("حافظ على دقة ٩٠٪ أو أعلى عبر ٢٠ اختبارًا متتاليًا.", "Keep 90% accuracy or higher over 20 quizzes in a row."); },
    category: "mastery",
    icon: "🎯",
    unlockedAt: null,
    progress: 14 / 20,
    get progressLabel() { return tx("14 / 20 اختبارًا", "14 / 20 quizzes"); },
  },
  {
    id: "subject-master",
    get title() { return tx("متقن المادة", "Subject master"); },
    get description() { return tx("أنهِ كل دروس مادة واحدة بدقة لا تقل عن ٨٠٪.", "Finish every lesson of one subject at 80% accuracy or more."); },
    category: "mastery",
    icon: "📚",
    unlockedAt: null,
    progress: 0.45,
    get progressLabel() { return tx("45% من الكيمياء", "45% of chemistry"); },
  },
  {
    id: "first-promotion",
    get title() { return tx("أول ترقية", "First promotion"); },
    get description() { return tx("اصعد من دوري إلى الدوري الأعلى لأول مرة.", "Move up from a league to the higher one for the first time."); },
    category: "social",
    icon: "⬆️",
    unlockedAt: daysAgo(21),
    progress: 1,
    get progressLabel() { return tx("مكتملة", "Completed"); },
  },
  {
    id: "duel-winner",
    get title() { return tx("المبارز", "The duelist"); },
    get description() { return tx("افز بخمسة تحديات ثنائية.", "Win five duels."); },
    category: "social",
    icon: "⚔️",
    unlockedAt: null,
    progress: 2 / 5,
    get progressLabel() { return tx("2 / 5 تحديات", "2 / 5 duels"); },
  },
];
