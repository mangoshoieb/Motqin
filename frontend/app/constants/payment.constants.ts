import {
  BundleAudience,
  FeatureKey,
  PaymentStatus,
  PurchaseOperation,
  SubscriptionStatus,
  UserRole,
  WalletTransactionType,
} from "../types/payment.types";
import { tx } from "@/app/lib/i18n";

export const PAYMENT_ROUTES = {
  BUNDLES: "/bundles",
  BUNDLE: (id: number) => `/bundles/${id}`,
  WALLET: "/wallet",
  WALLET_TRANSACTIONS: "/wallet/transactions",
  RECHARGE: "/payment/recharge-wallet",
  RECHARGE_STATUS: (reference: string) => `/payment/recharges/${encodeURIComponent(reference)}`,
  MY_SUBSCRIPTION: "/subscription/me",
  SUBSCRIPTION_HISTORY: "/subscription/history",
  PREVIEW: "/subscription/preview",
  PURCHASE: "/subscription/purchase",
  MY_PARTNER: "/partners/me",
};

export const ADMIN_PAYMENT_ROUTES = {
  BUNDLES: "/admin/bundles",
  BUNDLE: (id: number) => `/admin/bundles/${id}`,
  BUNDLE_FEATURES: (id: number) => `/admin/bundles/${id}/features`,
  DEACTIVATE_BUNDLE: (id: number) => `/admin/bundles/${id}/deactivate`,
  APPLY_CATALOGUE: "/admin/bundles/catalogue/apply",
  FEATURES: "/admin/features",
  COUPONS: "/admin/coupons",
  COUPON: (id: number) => `/admin/coupons/${id}`,
  COUPON_USAGE: (id: number) => `/admin/coupons/${id}/usage`,
  BATCHES: "/admin/coupons/batches",
  BATCH_USAGE: (id: number) => `/admin/coupons/batches/${id}/usage`,
  PARTNERS: "/admin/partners",
  PARTNER: (id: number) => `/admin/partners/${id}`,
  PARTNER_USER: (id: number) => `/admin/partners/${id}/user`,
  PARTNER_REPORT: (id: number) => `/admin/partners/${id}/report`,
  MISMATCHES: "/admin/payments/mismatches",
  ADMINS: "/admin/admins",
  ADMIN: (userId: string) => `/admin/admins/${userId}`,
  USER_ROLE: (userId: string) => `/admin/users/${userId}/role`,
};

// Server limits on a top-up.
export const RECHARGE_MIN = 10;
export const RECHARGE_PRESETS = [50, 100, 200, 500];
// How often an open top-up is re-checked, and for how long at that pace.
export const RECHARGE_POLL_MS = 3000;
export const RECHARGE_SLOW_POLL_MS = 10_000;
export const RECHARGE_FAST_POLL_FOR_MS = 3 * 60_000;

export const WALLET_PAGE_SIZE = 20;
export const COUPONS_PAGE_SIZE = 20;

// --- Who's who ---------------------------------------------------------------

// Accounts the plans list treats as teachers ("teacher and above").
export const TEACHER_ROLES: string[] = ["Teacher", "ContentManager", "SupportModerator", "Manager", "Admin", "Support"];
export const PARENT_ROLES: string[] = ["ParentOrMonitor", "Parent"];
// The admin dashboard: Manager and Admin; the admins screen: Admin only.
export const MANAGER_ROLES: string[] = ["Manager", "Admin"];
export const ADMIN_ROLES: string[] = ["Admin"];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  get Student() { return tx("متعلم", "Learner"); },
  get Teacher() { return tx("مدرس", "Teacher"); },
  get ParentOrMonitor() { return tx("ولي أمر / مرشد", "Parent / mentor"); },
  get ContentManager() { return tx("مدير محتوى", "Content manager"); },
  get SupportModerator() { return tx("دعم فني", "Support"); },
  get Manager() { return tx("مدير", "Manager"); },
  get Admin() { return tx("مسؤول النظام", "System admin"); },
};

export const AUDIENCES: { value: BundleAudience; label: string }[] = [
  { value: "Student", get label() { return tx("متعلم", "Learner"); } },
  { value: "Teacher", get label() { return tx("مدرس", "Teacher"); } },
  { value: "Mentor", get label() { return tx("ولي أمر ومرشد", "Parent and mentor"); } },
];

export const AUDIENCE_LABELS: Record<BundleAudience, string> = {
  get Student() { return tx("المتعلمون", "Learners"); },
  get Teacher() { return tx("المدرسون", "Teachers"); },
  get Mentor() { return tx("أولياء الأمور والمرشدون", "Parents and mentors"); },
};

// --- Plans -------------------------------------------------------------------

// Arabic names for the catalogue's tiers (the part of the code before the
// dash). The API's titles and descriptions are English.
export const TIER_META: Record<string, { name: string; tagline: string }> = {
  S1: { get name() { return tx("بلس", "Plus"); }, get tagline() { return tx("للمتعلمين الذين يحتاجون المخطط والمراجعة مع قليل من مساعدة الذكاء الاصطناعي", "For learners who need the planner and reviews with a little AI help"); } },
  S2: { get name() { return tx("متقن", "Motqin"); }, get tagline() { return tx("للمذاكرة اليومية: أسئلة بالذكاء الاصطناعي من كل درس وملف، ومتابعة تقدمك طوال الترم", "For daily study: AI questions from every lesson and file, and tracking your progress all term"); } },
  S3: { get name() { return tx("متقن Pro", "Motqin Pro"); }, get tagline() { return tx("للطامحين للقمة: أكبر قدر من الذكاء الاصطناعي، محتوى خاص بلا حدود، ومشرفون أكثر", "For those aiming for the top: the most AI, unlimited own content, and more mentors"); } },
  T1: { get name() { return tx("خصوصي", "Private"); }, get tagline() { return tx("لمدرس لديه مجموعات قليلة في البيت أو في سنتر صغير", "For a teacher with a few groups at home or in a small center"); } },
  T2: { get name() { return tx("سنتر", "Center"); }, get tagline() { return tx("لمدرس لديه عدة مجموعات في السنتر ومساعد أو اثنان", "For a teacher with several groups at a center and an assistant or two"); } },
  T3: { get name() { return tx("أكاديمية", "Academy"); }, get tagline() { return tx("لكبار مدرسي الثانوية في أكثر من سنتر مع فريق مساعدين كامل", "For leading secondary teachers across several centers with a full assistant team"); } },
  M1: { get name() { return tx("أسرة", "Family"); }, get tagline() { return tx("لأولياء الأمور لمتابعة حتى 3 أبناء", "For parents to follow up to 3 children"); } },
  M2: { get name() { return tx("مرشد", "Mentor"); }, get tagline() { return tx("للمدرسين الخصوصيين والمرشدين لمتابعة حتى 15 متعلمًا", "For private tutors and mentors to follow up to 15 learners"); } },
  M3: { get name() { return tx("مشرف", "Supervisor"); }, get tagline() { return tx("للمدارس والسناتر والمشرفين لمتابعة حتى 100 متعلم", "For schools, centers and supervisors to follow up to 100 learners"); } },
};

// The middle plan of each audience gets the "most popular" card.
export const HIGHLIGHTED_TIERS = ["S2", "T2", "M2"];

export const TERM_MONTHS = [1, 6, 12] as const;
export type TermMonths = (typeof TERM_MONTHS)[number];

export const TERM_LABELS: Record<TermMonths, string> = {
  get 1() { return tx("شهر واحد", "1 month"); },
  get 6() { return tx("6 أشهر", "6 months"); },
  get 12() { return tx("12 شهرًا", "12 months"); },
};

export const TERM_EVERY: Record<TermMonths, string> = {
  get 1() { return tx("كل شهر", "every month"); },
  get 6() { return tx("كل 6 أشهر", "every 6 months"); },
  get 12() { return tx("كل سنة", "every year"); },
};

// Plan cards list these features, in this order; the comparison table shows
// all of the audience's features.
export const CARD_FEATURES: Record<BundleAudience, FeatureKey[]> = {
  Student: ["AiImageQuestion", "AiPdfQuestions", "AiStudyPlanner", "CustomQuestions", "PerformanceRange", "Mentors"],
  Teacher: ["TrackingTables", "TrackedStudents", "ParentMessages", "TableAssistants", "ExcelImports", "TablePerformance"],
  Mentor: ["Mentees"],
};

// Student plan cards: the features grouped by main feature, worded as in the
// subscription redesign. "feature" is the bundle feature whose limit shows on
// the row; rows without one are included in every plan. A two-part label
// ("صورة ← معلومة") reads as "turn a photo into a flashcard".
export interface CardFeatureRow {
  label: string | [string, string];
  feature?: FeatureKey;
}

// group: the main feature (bundle.groups) the heading's checkbox keeps or drops.
export const STUDENT_CARD_GROUPS: { group: string; title: string; rows: CardFeatureRow[] }[] = [
  {
    group: "StudyPlanner",
    get title() { return tx("المخطط", "Planner"); },
    rows: [
      { label: "To-do list" },
      { label: "Timer" },
      { label: "Notes section" },
      { get label() { return tx("التخطيط بالذكاء الاصطناعي", "AI planning"); }, feature: "AiStudyPlanner" },
      { get label() { return tx("لوحة الأسبوع", "Week board"); } },
      { get label() { return tx("تتبع الأداء", "Performance tracking"); }, feature: "PerformanceRange" },
    ],
  },
  {
    group: "SpacedRepetition",
    get title() { return tx("التكرار المتباعد", "Spaced repetition"); },
    rows: [
      { get label() { return tx("فترات تكرار حسب المادة", "Review intervals per subject"); } },
      {
        get label(): [string, string] { return [tx("صورة", "Image"), tx("معلومة", "point")]; },
        feature: "AiImageQuestion",
      },
      {
        get label(): [string, string] { return ["PDF", tx("معلومات جاهزة", "ready points")]; },
        feature: "AiPdfQuestions",
      },
      { get label() { return tx("إنشاء مواد مخصصة", "Create your own subjects"); }, feature: "CustomSubjects" },
      { get label() { return tx("دروس مخصصة", "Your own lessons"); }, feature: "CustomLessons" },
      { get label() { return tx("بنك أسئلتك", "Your question bank"); }, feature: "CustomQuestions" },
    ],
  },
  {
    group: "DistractionBlocker",
    get title() { return tx("منع المشتتات", "Distraction blocker"); },
    rows: [
      { get label() { return tx("جلسات تركيز بلا مشتتات", "Distraction-free focus sessions"); }, feature: "BlockerSessions" },
      { get label() { return tx("جداول حجب مخصصة", "Custom blocking schedules"); }, feature: "BlockerSchedules" },
      { get label() { return tx("حجب تلقائي حسب الجدول", "Automatic blocking by schedule"); } },
      { get label() { return tx("قفل الإعدادات من المشرف", "Settings locked by your mentor"); } },
    ],
  },
  {
    group: "Mentor",
    get title() { return tx("الإشراف والمتابعة", "Mentoring and follow-up"); },
    rows: [
      { get label() { return tx("تابع أصدقاءك واجعلهم يتابعوك", "Follow your friends and let them follow you"); }, feature: "Mentees" },
      { get label() { return tx("مشرف يتابع أداءك", "A mentor follows your performance"); }, feature: "Mentors" },
      { get label() { return tx("يتابع مانع المشتتات ويقفله", "Follows and locks the distraction blocker"); } },
    ],
  },
];

// "≈ X ج.م per student a month" under teacher and mentor cards.
export const PER_UNIT_FEATURE: Partial<Record<BundleAudience, { feature: FeatureKey; label: string }>> = {
  Teacher: { feature: "TrackedStudents", get label() { return tx("للمتعلم شهريًا", "per learner monthly"); } },
  Mentor: { feature: "Mentees", get label() { return tx("للمتعلم المتابَع شهريًا", "per followed learner monthly"); } },
};

export const FEATURE_META: Record<FeatureKey, { label: string; note?: string }> = {
  StudySessions: { get label() { return tx("جلسات المذاكرة", "Study sessions"); } },
  AiStudyPlanner: { get label() { return tx("المخطط الذكي بالذكاء الاصطناعي", "AI smart planner"); }, get note() { return tx("كل استخدام = تخطيط أسبوع", "Each use = one week planned"); } },
  PerformanceRange: { get label() { return tx("تقارير الأداء لأي فترة", "Performance reports for any period"); }, get note() { return tx("التقرير الأساسي متاح دائمًا", "The basic report is always available"); } },
  SpacedRepetitionSessions: { get label() { return tx("جلسات المراجعة المتباعدة", "Spaced-repetition sessions"); } },
  AiImageQuestion: { get label() { return tx("أسئلة من الصور بالذكاء الاصطناعي", "AI questions from images"); } },
  AiPdfQuestions: { get label() { return tx("أسئلة من ملفات PDF بالذكاء الاصطناعي", "AI questions from PDF files"); }, get note() { return tx("حتى 20 صفحة = استخدام واحد", "Up to 20 pages = one use"); } },
  CustomSubjects: { get label() { return tx("موادك الخاصة", "Your own subjects"); } },
  CustomLessons: { get label() { return tx("دروسك الخاصة", "Your own lessons"); } },
  CustomQuestions: { get label() { return tx("أسئلتك الخاصة", "Your own questions"); }, get note() { return tx("الأسئلة المولدة بالذكاء الاصطناعي تُحسب أيضًا", "AI-generated questions count too"); } },
  CustomReviewIntervals: { get label() { return tx("فترات مراجعة مخصصة", "Custom review intervals"); }, get note() { return tx("بدونها تُستخدم الفترات الافتراضية", "Without it, the default intervals are used"); } },
  BlockerSchedules: { get label() { return tx("جداول منع المشتتات المحفوظة", "Saved blocking schedules"); } },
  BlockerSessions: { get label() { return tx("جلسات منع المشتتات", "Blocking sessions"); } },
  Mentors: { get label() { return tx("المشرفون على المتعلم", "The learner's mentors"); } },
  TrackingTables: { get label() { return tx("جداول المتابعة (المجموعات)", "Tracking tables (groups)"); } },
  TrackedStudents: { get label() { return tx("المتعلمون في كل الجداول", "Learners across all tables"); } },
  TableAssistants: { get label() { return tx("المساعدون", "Assistants"); } },
  ExcelImports: { get label() { return tx("الاستيراد من Excel", "Import from Excel"); }, get note() { return tx("حتى 5 ميجا و1000 صف للملف", "Up to 5 MB and 1000 rows per file"); } },
  TablePerformance: { get label() { return tx("تحليل أداء الجدول", "Table performance analysis"); } },
  ParentMessages: { get label() { return tx("تقارير واتساب لأولياء الأمور", "WhatsApp reports for parents"); }, get note() { return tx("تُحسب عند الإرسال فعلًا", "Counted when actually sent"); } },
  Mentees: { get label() { return tx("المتعلمون الذين تتابعهم", "Learners you follow"); } },
};

export const FEATURE_GROUP_LABELS: Record<string, string> = {
  get StudyPlanner() { return tx("المخطط", "Planner"); },
  get SpacedRepetition() { return tx("المراجعة المتباعدة", "Spaced repetition"); },
  get DistractionBlocker() { return tx("منع المشتتات", "Distraction blocker"); },
  get Mentor() { return tx("الإشراف والمتابعة", "Mentoring and follow-up"); },
  get TrackingTables() { return tx("جداول المتابعة", "Tracking tables"); },
};

// The main features in the order the catalogue lists them.
export const MAIN_FEATURES = ["StudyPlanner", "SpacedRepetition", "DistractionBlocker", "TrackingTables", "Mentor"];

// Which main features have features for each audience (group discounts may
// only name these).
export const AUDIENCE_GROUPS: Record<BundleAudience, string[]> = {
  Student: ["StudyPlanner", "SpacedRepetition", "DistractionBlocker", "Mentor"],
  Teacher: ["TrackingTables", "Mentor"],
  Mentor: ["Mentor"],
};

// Admin limits on group discounts.
export const GROUP_DISCOUNT_MIN = 5;
export const GROUP_DISCOUNT_MAX = 90;

// --- Subscription and wallet -----------------------------------------------

export const OPERATION_META: Record<PurchaseOperation, { label: string; hint: string }> = {
  Purchase: { get label() { return tx("شراء", "Purchase"); }, get hint() { return tx("تبدأ الباقة الآن.", "The plan starts now."); } },
  Renewal: { get label() { return tx("تجديد", "Renewal"); }, get hint() { return tx("تبدأ الآن، وتُحسب من تاريخ انتهاء باقتك السابقة.", "Starts now, counted from your previous plan's end date."); } },
  Upgrade: { get label() { return tx("ترقية", "Upgrade"); }, get hint() { return tx("تبدأ الآن وتنتهي مع باقتك الحالية، وتدفع الفرق عن الأيام المتبقية فقط.", "Starts now and ends with your current plan; you pay the difference for the days left only."); } },
};

export const SUBSCRIPTION_STATUS_META: Record<SubscriptionStatus, { label: string; className: string }> = {
  Active: { get label() { return tx("نشطة", "Active"); }, className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  Expired: { get label() { return tx("منتهية", "Expired"); }, className: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300" },
  Replaced: { get label() { return tx("استُبدلت", "Replaced"); }, className: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300" },
};

export const TRANSACTION_TYPE_LABELS: Record<WalletTransactionType, string> = {
  get Deposit() { return tx("شحن المحفظة", "Wallet top-up"); },
  get Subscribe() { return tx("اشتراك", "Subscription"); },
  get Renewal() { return tx("تجديد", "Renewal"); },
  get Upgrade() { return tx("ترقية", "Upgrade"); },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; className: string }> = {
  Pending: { get label() { return tx("جاري المعالجة", "Processing"); }, className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  Succeeded: { get label() { return tx("تم", "Done"); }, className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  Failed: { get label() { return tx("فشل", "Failed"); }, className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  Expired: { get label() { return tx("انتهت", "Expired"); }, className: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300" },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  get card() { return tx("بطاقة", "Card"); },
  get wallet() { return tx("محفظة موبايل", "Mobile wallet"); },
  get kiosk() { return tx("فوري", "Fawry"); },
};

// The discount announced under the wallet on the plans page. There's no API
// for announcements yet, so it's set here: change the code/percent for a new
// offer, or set it to null to hide the section. The coupon itself is still
// checked by the server when applied.
export const COUPON_ANNOUNCEMENT: { code: string; percent: number; title: string; subtitle: string } | null = {
  code: "MOTQIN10",
  percent: 10,
  get title() { return tx("خصم جديد على كل الباقات", "A new discount on every plan"); },
  get subtitle() { return tx("استخدم الكوبون واشترك بسعر أقل لفترة محدودة.", "Use the coupon and subscribe for less, for a limited time."); },
};
