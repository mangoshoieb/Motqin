import {
  CalendarDays,
  GraduationCap,
  Hash,
  ListChecks,
  ToggleRight,
  Type,
  type LucideIcon,
} from "lucide-react";
import {
  AssistantPermissionItem,
  ColumnType,
  CoreField,
  FilterOp,
  PerformanceFlag,
  PerformanceFlagsLookup,
  ReportMessageStatus,
} from "../types/tracking-table.types";
import { tx } from "@/app/lib/i18n";

const BASE = "/tracking-tables";

export const TRACKING_TABLE_ROUTES = {
  TABLES: BASE,
  TABLE: (groupId: string) => `${BASE}/${groupId}`,
  RESTORE_TABLE: (groupId: string) => `${BASE}/${groupId}/restore`,
  COLUMNS: (groupId: string) => `${BASE}/${groupId}/columns`,
  COLUMN: (groupId: string, columnId: string) => `${BASE}/${groupId}/columns/${columnId}`,
  RESTORE_COLUMN: (groupId: string, columnId: string) =>
    `${BASE}/${groupId}/columns/${columnId}/restore`,
  COLUMN_ORDER: (groupId: string) => `${BASE}/${groupId}/columns/order`,
  ROWS: (groupId: string) => `${BASE}/${groupId}/rows`,
  ROW: (groupId: string, rowId: number) => `${BASE}/${groupId}/rows/${rowId}`,
  RESTORE_ROW: (groupId: string, rowId: number) => `${BASE}/${groupId}/rows/${rowId}/restore`,
  QUERY_ROWS: (groupId: string) => `${BASE}/${groupId}/rows/query`,
  CORE_FIELDS: (groupId: string) => `${BASE}/${groupId}/core-fields`,
  IMPORT_PREVIEW: `${BASE}/import/preview`,
  IMPORT: `${BASE}/import`,
  EXPORT: (groupId: string) => `${BASE}/${groupId}/export`,
  REPORT_TEMPLATES: `${BASE}/report-templates`,
  PREPARE_REPORT: (groupId: string) => `${BASE}/${groupId}/prepare-report`,
  PREPARED_REPORTS: `${BASE}/reports/prepared`,
  REPORTS: `${BASE}/reports`,
  REPORT: (batchId: string) => `${BASE}/reports/${batchId}`,
  ALLOW_REPORT: (batchId: string) => `${BASE}/reports/${batchId}/allow`,
  STOP_REPORT: (batchId: string) => `${BASE}/reports/${batchId}/stop`,
  // 1–20 exam columns, oldest first. Reads only.
  PERFORMANCE: (groupId: string) => `${BASE}/${groupId}/performance`,
  // The teacher's assistants, and (as an assistant) the teachers I assist.
  ASSISTANTS: `${BASE}/assistants`,
  ASSISTANT: (id: number) => `${BASE}/assistants/${id}`,
  ASSISTING: `${BASE}/assisting`,
  ASSISTING_LINK: (id: number) => `${BASE}/assisting/${id}`,
};

// Backend limits, so the UI can stop before the server refuses.
export const TRACKING_LIMITS = {
  TABLE_NAME: 100,
  COLUMN_NAME: 50,
  STUDENT_NAME: 150,
  TEXT_VALUE: 500,
  MAX_SCORE: 1000,
  IMPORT_FILE_BYTES: 5 * 1024 * 1024,
};

export const ROWS_PAGE_SIZE = 100;

// Who sees the page. The admin roles are the ones the backend lets into its
// tracking-table admin screen. Assistants get in too, through their links.
export const TRACKING_TABLE_ROLES = ["Teacher", "Admin", "Manager", "Support"];

export const MAX_ASSISTANTS = 10;

// GET /lookups/assistant-permissions as the guide gives it, in display order —
// used until the lookup answers (it isn't on every server yet).
export const ASSISTANT_PERMISSIONS_FALLBACK: AssistantPermissionItem[] = [
  { value: 1, key: "CreateTables", nameAr: "إنشاء جداول", nameEn: "Create tables" }, // i18n-ok (lookup fallback)
  { value: 2, key: "EditTables", nameAr: "تعديل الجداول والأعمدة", nameEn: "Edit tables and columns" }, // i18n-ok (lookup fallback)
  { value: 4, key: "AddRows", nameAr: "إضافة متعلمين", nameEn: "Add learners" }, // i18n-ok (lookup fallback)
  { value: 8, key: "EditRows", nameAr: "تعديل بيانات المتعلمين", nameEn: "Edit learners" }, // i18n-ok (lookup fallback)
  { value: 16, key: "DeleteRows", nameAr: "حذف المتعلمين", nameEn: "Delete learners" }, // i18n-ok (lookup fallback)
  { value: 32, key: "DeleteTables", nameAr: "حذف الجداول", nameEn: "Delete tables" }, // i18n-ok (lookup fallback)
  { value: 64, key: "Import", nameAr: "استيراد من Excel", nameEn: "Import from Excel" }, // i18n-ok (lookup fallback)
  { value: 128, key: "Export", nameAr: "تصدير إلى Excel", nameEn: "Export to Excel" }, // i18n-ok (lookup fallback)
  { value: 256, key: "PrepareReports", nameAr: "تجهيز تقارير أولياء الأمور", nameEn: "Prepare parent reports" }, // i18n-ok (lookup fallback)
  { value: 512, key: "SendReports", nameAr: "إرسال التقارير", nameEn: "Send reports" }, // i18n-ok (lookup fallback)
];

export const COLUMN_TYPES: Record<
  ColumnType,
  { label: string; hint: string; Icon: LucideIcon }
> = {
  Text: { get label() { return tx("نص", "Text"); }, get hint() { return tx("ملاحظة قصيرة حتى 500 حرف", "A short note up to 500 characters"); }, Icon: Type },
  Number: { get label() { return tx("رقم", "Number"); }, get hint() { return tx("حضور، واجبات، أي عدد", "Attendance, homework, any number"); }, Icon: Hash },
  Date: { get label() { return tx("تاريخ", "Date"); }, get hint() { return tx("موعد تسليم أو حصة", "A due date or class"); }, Icon: CalendarDays },
  YesNo: { get label() { return tx("نعم / لا", "Yes / No"); }, get hint() { return tx("سلّم الواجب؟ حضر؟", "Handed in? Attended?"); }, Icon: ToggleRight },
  Choice: { get label() { return tx("اختيار", "Choice"); }, get hint() { return tx("قائمة تحددها: ممتاز، جيد...", "A list you set: excellent, good..."); }, Icon: ListChecks },
  Exam: { get label() { return tx("امتحان", "Exam"); }, get hint() { return tx("درجة من الدرجة النهائية أو غائب", "A mark out of the full mark, or absent"); }, Icon: GraduationCap },
};

export const COLUMN_TYPE_ORDER: ColumnType[] = ["Exam", "Number", "YesNo", "Choice", "Date", "Text"];

export const CORE_FIELD_LABELS: Record<CoreField, string> = {
  get name() { return tx("اسم المتعلم", "Learner name"); },
  get studentPhone() { return tx("رقم المتعلم", "Learner phone"); },
  get parentPhone() { return tx("رقم ولي الأمر", "Parent phone"); },
};

export const CORE_FIELDS: CoreField[] = ["name", "studentPhone", "parentPhone"];

export const ABSENT = "absent";

export const FILTER_OP_LABELS: Record<FilterOp, string> = {
  get eq() { return tx("يساوي", "Equals"); },
  get neq() { return tx("لا يساوي", "Doesn't equal"); },
  get contains() { return tx("يحتوي على", "Contains"); },
  get gt() { return tx("أكبر من", "Greater than"); },
  get gte() { return tx("أكبر من أو يساوي", "Greater than or equal"); },
  get lt() { return tx("أقل من", "Less than"); },
  get lte() { return tx("أقل من أو يساوي", "Less than or equal"); },
  get empty() { return tx("فارغ", "Empty"); },
  get notEmpty() { return tx("غير فارغ", "Not empty"); },
  get in() { return tx("أحد", "Any of"); },
};

// Same ops, worded for dates.
export const DATE_OP_LABELS: Partial<Record<FilterOp, string>> = {
  get eq() { return tx("في يوم", "On"); },
  get gt() { return tx("بعد", "After"); },
  get lt() { return tx("قبل", "Before"); },
};

// The whole-table look: one accent color and one row size, kept per table in
// the browser (the API has nowhere to store them).
export type TableColor =
  | "blue"
  | "violet"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan"
  | "orange"
  | "slate";

export const TABLE_COLORS: Record<
  TableColor,
  { label: string; swatch: string; gradient: string; soft: string; text: string; ring: string }
> = {
  blue: {
    get label() { return tx("أزرق", "Blue"); },
    swatch: "bg-blue-500 dark:bg-blue-700",
    gradient: "from-blue-500 dark:from-blue-700 to-indigo-600 dark:to-indigo-800",
    soft: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-700 dark:text-blue-300",
    ring: "ring-blue-500",
  },
  violet: {
    get label() { return tx("بنفسجي", "Violet"); },
    swatch: "bg-violet-500 dark:bg-violet-700",
    gradient: "from-violet-500 dark:from-violet-700 to-purple-600 dark:to-purple-800",
    soft: "bg-violet-50 dark:bg-violet-950/40",
    text: "text-violet-700 dark:text-violet-300",
    ring: "ring-violet-500",
  },
  emerald: {
    get label() { return tx("أخضر", "Green"); },
    swatch: "bg-emerald-500 dark:bg-emerald-700",
    gradient: "from-emerald-500 dark:from-emerald-700 to-teal-600 dark:to-teal-800",
    soft: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    ring: "ring-emerald-500",
  },
  amber: {
    get label() { return tx("ذهبي", "Gold"); },
    swatch: "bg-amber-500 dark:bg-amber-700",
    gradient: "from-amber-400 dark:from-amber-600 to-orange-500 dark:to-orange-700",
    soft: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    ring: "ring-amber-500",
  },
  rose: {
    get label() { return tx("وردي", "Pink"); },
    swatch: "bg-rose-500 dark:bg-rose-700",
    gradient: "from-rose-500 dark:from-rose-700 to-pink-600 dark:to-pink-800",
    soft: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-700 dark:text-rose-300",
    ring: "ring-rose-500",
  },
  cyan: {
    get label() { return tx("سماوي", "Sky"); },
    swatch: "bg-cyan-500 dark:bg-cyan-700",
    gradient: "from-cyan-500 dark:from-cyan-700 to-sky-600 dark:to-sky-800",
    soft: "bg-cyan-50 dark:bg-cyan-950/40",
    text: "text-cyan-700 dark:text-cyan-300",
    ring: "ring-cyan-500",
  },
  orange: {
    get label() { return tx("برتقالي", "Orange"); },
    swatch: "bg-orange-500 dark:bg-orange-700",
    gradient: "from-orange-500 dark:from-orange-700 to-red-500 dark:to-red-700",
    soft: "bg-orange-50 dark:bg-orange-950/40",
    text: "text-orange-700 dark:text-orange-300",
    ring: "ring-orange-500",
  },
  slate: {
    get label() { return tx("رمادي", "Gray"); },
    swatch: "bg-slate-500",
    gradient: "from-slate-500 to-zinc-700",
    soft: "bg-slate-100 dark:bg-slate-800/60",
    text: "text-slate-700 dark:text-slate-300",
    ring: "ring-slate-500",
  },
};

export const TABLE_COLOR_ORDER = Object.keys(TABLE_COLORS) as TableColor[];

export type TableDensity = "compact" | "normal" | "roomy";

export const TABLE_DENSITIES: Record<
  TableDensity,
  { label: string; row: string; cell: string; text: string }
> = {
  compact: { get label() { return tx("صغير", "Small"); }, row: "h-9", cell: "px-2.5", text: "text-xs" },
  normal: { get label() { return tx("متوسط", "Medium"); }, row: "h-12", cell: "px-3.5", text: "text-sm" },
  roomy: { get label() { return tx("كبير", "Large"); }, row: "h-16", cell: "px-4", text: "text-[15px]" },
};

export const TABLE_DENSITY_ORDER: TableDensity[] = ["compact", "normal", "roomy"];

// Choice values get a stable chip color by their position in the options.
export const CHOICE_CHIP_COLORS = [
  "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200",
  "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200",
  "bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200",
  "bg-zinc-200 text-zinc-800 dark:bg-zinc-500/20 dark:text-zinc-200",
];

// --- Reports ---------------------------------------------------------------

// Where a template blank can take its text from (besides a column id or
// "text:..." fixed text).
export const REPORT_BLANK_SOURCES = [
  { value: "studentName", get label() { return tx("اسم المتعلم", "Learner name"); } },
  { value: "groupName", get label() { return tx("اسم المجموعة", "Group name"); } },
  { value: "teacherName", get label() { return tx("اسم المعلم", "Teacher name"); } },
];

export const REPORT_TEXT_PREFIX = "text:";

export const SKIP_REASON_LABELS: Record<string, string> = {
  get no_parent_phone() { return tx("لا يوجد رقم ولي أمر", "No parent phone"); },
  get no_messages() { return tx("ولي الأمر لا يستقبل رسائل", "The parent doesn't receive messages"); },
  get empty_value() { return tx("خانة فارغة", "Empty cell"); },
};

export const REPORT_STATUS_META: Record<
  ReportMessageStatus,
  { label: string; className: string }
> = {
  Draft: { get label() { return tx("مسودة", "Draft"); }, className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" },
  Queued: { get label() { return tx("في الانتظار", "Queued"); }, className: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" },
  Sending: { get label() { return tx("جارٍ الإرسال", "Sending"); }, className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" },
  Sent: { get label() { return tx("تم الإرسال", "Sent"); }, className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" },
  Failed: { get label() { return tx("فشل", "Failed"); }, className: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" },
  Skipped: { get label() { return tx("تم التخطي", "Skipped"); }, className: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" },
  Cancelled: { get label() { return tx("أُلغي", "Cancelled"); }, className: "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300" },
};

// --- Performance report ----------------------------------------------------

// GET /lookups/performance-flags as the guide gives it — used until the
// lookup answers.
export const PERFORMANCE_FLAGS_FALLBACK: PerformanceFlagsLookup = {
  standings: [
    { key: "above", nameAr: "فوق المتوسط", nameEn: "Above average" }, // i18n-ok (lookup fallback)
    { key: "average", nameAr: "متوسط", nameEn: "Average" }, // i18n-ok (lookup fallback)
    { key: "below", nameAr: "تحت المتوسط", nameEn: "Below average" }, // i18n-ok (lookup fallback)
  ],
  flags: [
    { key: "fell_from_full_mark", nameAr: "تراجع بعد الدرجة النهائية", nameEn: "Fell after a full mark" }, // i18n-ok (lookup fallback)
    { key: "dropped_below_average", nameAr: "نزل تحت المتوسط", nameEn: "Dropped below average" }, // i18n-ok (lookup fallback)
    { key: "rose_above_average", nameAr: "صعد فوق المتوسط", nameEn: "Rose above average" }, // i18n-ok (lookup fallback)
    { key: "big_drop", nameAr: "هبوط كبير", nameEn: "Big drop" }, // i18n-ok (lookup fallback)
    { key: "improving", nameAr: "في تحسن", nameEn: "Improving" }, // i18n-ok (lookup fallback)
    { key: "declining", nameAr: "في تراجع", nameEn: "Declining" }, // i18n-ok (lookup fallback)
    { key: "always_below", nameAr: "دائماً تحت المتوسط", nameEn: "Always below average" }, // i18n-ok (lookup fallback)
    { key: "inconsistent", nameAr: "مستوى غير ثابت", nameEn: "Inconsistent" }, // i18n-ok (lookup fallback)
    { key: "often_absent", nameAr: "كثير الغياب", nameEn: "Often absent" }, // i18n-ok (lookup fallback)
    { key: "missing_scores", nameAr: "درجات غير مسجلة", nameEn: "Missing scores" }, // i18n-ok (lookup fallback)
  ],
};

// Flags that call for a closer look get the warm chip; the rest are neutral
// or good news.
export const WORRYING_FLAGS: PerformanceFlag[] = [
  "fell_from_full_mark",
  "dropped_below_average",
  "big_drop",
  "declining",
  "always_below",
  "often_absent",
];
export const GOOD_FLAGS: PerformanceFlag[] = ["rose_above_average", "improving"];

export const MAX_REPORT_EXAMS = 20;

// Quota codes on prepare-report / allow that mean "buy or upgrade a bundle".
export const REPORT_PLAN_CODES = ["not_in_plan", "quota_exhausted"];

// How often an open report's progress is re-read while it is sending.
export const REPORT_POLL_MS = 3000;
