import {
  ADMIN_ROLES,
  FEATURE_META,
  MANAGER_ROLES,
  PARENT_ROLES,
  TEACHER_ROLES,
  TERM_LABELS,
  TERM_MONTHS,
  TIER_META,
  type TermMonths,
} from "../constants/payment.constants";
import { parseMoment } from "./date";
import {
  Bundle,
  BundleAudience,
  BundleFeature,
  FeatureAccess,
  FeatureKey,
  FeatureType,
  PurchasePreview,
} from "../types/payment.types";
import { dateFormat, tx } from "@/app/lib/i18n";

// --- Roles -------------------------------------------------------------------

type RoleCarrier = { role?: string | null; roles?: string[] } | null | undefined;

const rolesOf = (user: RoleCarrier) => [...(user?.roles ?? []), ...(user?.role ? [user.role] : [])];

export const hasAnyRole = (user: RoleCarrier, roles: string[]) => rolesOf(user).some((r) => roles.includes(r));

export const isTeacherAccount = (user: RoleCarrier) => hasAnyRole(user, TEACHER_ROLES);
export const isManager = (user: RoleCarrier) => hasAnyRole(user, MANAGER_ROLES);
export const isAdmin = (user: RoleCarrier) => hasAnyRole(user, ADMIN_ROLES);

// Which plan tabs an account sees: admins all three; teachers their own and
// the student plans; students and parents the student and parent plans.
export const visibleAudiences = (user: RoleCarrier): BundleAudience[] =>
  isManager(user) ? ["Student", "Teacher", "Mentor"] : isTeacherAccount(user) ? ["Teacher", "Student"] : ["Student", "Mentor"];

// The plans an account sees first — the server's own default for /bundles.
export const audienceForUser = (user: RoleCarrier): BundleAudience =>
  isTeacherAccount(user) ? "Teacher" : hasAnyRole(user, PARENT_ROLES) ? "Mentor" : "Student";

// --- Dates and money -----------------------------------------------------------

// createdAt / updatedAt: UTC moments, shown in the viewer's clock (lib/date).
export const toUtcDate = (iso: string | null | undefined) => parseMoment(iso);

const dayFormat = dateFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" });
const dateTimeFormat = dateFormat("ar-EG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const formatDay = (iso: string | null | undefined) => {
  const date = toUtcDate(iso);
  return date ? dayFormat.format(date) : "—";
};

export const formatDateTime = (iso: string | null | undefined) => {
  const date = toUtcDate(iso);
  return date ? dateTimeFormat.format(date) : "—";
};

const moneyFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const formatMoney = (amount: number) => moneyFormat.format(amount);
export const formatEgp = (amount: number) => tx(`${formatMoney(amount)} ج.م`, `EGP ${formatMoney(amount)}`);

// --- Plans ---------------------------------------------------------------------

// "S2-6M" → "S2". Plans without a catalogue code (made in the dashboard)
// have no tier.
export const tierOf = (bundle: Pick<Bundle, "code">) => bundle.code?.split("-")[0] ?? null;

export const termOf = (bundle: Pick<Bundle, "code" | "durationDays">): TermMonths | null => {
  const suffix = bundle.code?.split("-")[1];
  const fromCode = suffix ? Number(suffix.replace(/m$/i, "")) : NaN;
  if (TERM_MONTHS.includes(fromCode as TermMonths)) return fromCode as TermMonths;
  const months = Math.round(bundle.durationDays / 30);
  return TERM_MONTHS.includes(months as TermMonths) ? (months as TermMonths) : months >= 12 ? 12 : null;
};

export const durationLabel = (bundle: Pick<Bundle, "code" | "durationDays">) => {
  const term = termOf(bundle);
  return term ? TERM_LABELS[term] : tx(`${bundle.durationDays} يوم`, `${bundle.durationDays} days`);
};

// "متقن · 6 أشهر"; free/guest and dashboard-made plans fall back sensibly.
export const bundleName = (bundle: Pick<Bundle, "code" | "durationDays" | "kind" | "title">) => {
  if (bundle.kind === "Free") return tx("الباقة المجانية", "Free plan");
  if (bundle.kind === "Guest") return tx("تجربة الزائر", "Guest trial");
  const tier = tierOf(bundle);
  const meta = tier ? TIER_META[tier] : undefined;
  return meta ? `${meta.name} · ${durationLabel(bundle)}` : arabicPlanTitle(bundle.title);
};

export const tierName = (tier: string) => TIER_META[tier]?.name ?? tier;

// Sales and usage lists carry the catalogue's English title only
// ("Motqin · 1 month"); read it back into the Arabic name.
const ENGLISH_TIERS: Record<string, string> = {
  plus: "S1",
  motqin: "S2",
  "motqin pro": "S3",
  private: "T1",
  center: "T2",
  academy: "T3",
  family: "M1",
  mentor: "M2",
  supervisor: "M3",
};

export const arabicPlanTitle = (title: string) => {
  const [name, term] = title.split(" · ");
  const tier = ENGLISH_TIERS[name?.trim().toLowerCase() ?? ""];
  const months = Number(term?.match(/\d+/)?.[0]);
  if (!tier) return title;
  const label = TERM_MONTHS.includes(months as TermMonths) ? TERM_LABELS[months as TermMonths] : term;
  return label ? `${TIER_META[tier].name} · ${label}` : TIER_META[tier].name;
};

export interface PlanTier {
  tier: string; // "S2"
  terms: Partial<Record<TermMonths, Bundle>>;
}

// Free, then the audience's plans as tiers with their three terms.
export const groupPlans = (bundles: Bundle[]) => {
  const free = bundles.find((b) => b.kind === "Free") ?? null;
  const byTier = new Map<string, PlanTier>();
  for (const bundle of bundles) {
    if (bundle.kind !== "Paid") continue;
    const tier = tierOf(bundle);
    const term = termOf(bundle);
    if (!tier || !term) continue;
    const entry = byTier.get(tier) ?? { tier, terms: {} };
    entry.terms[term] = bundle;
    byTier.set(tier, entry);
  }
  const tiers = [...byTier.values()].sort((a, b) => a.tier.localeCompare(b.tier));
  return { free, tiers };
};

// The saving of a longer term against paying the 1-month price every month.
export const savingPercent = (price: number, monthlyPrice: number | undefined, months: number) => {
  if (!monthlyPrice || months <= 1) return 0;
  return Math.max(0, Math.round((1 - price / (monthlyPrice * months)) * 100));
};

// --- Features ------------------------------------------------------------------

export const featureLabel = (key: string, fallback?: string) =>
  FEATURE_META[key as FeatureKey]?.label ?? fallback ?? key;

export const featureNote = (key: string) => FEATURE_META[key as FeatureKey]?.note;

export const isFeatureOn = (feature: Pick<BundleFeature, "access">) => feature.access !== "Off";

// "100 شهريًا", "حتى 15", tx("بلا حدود", "Unlimited"), tx("متاح", "Available").
export const featureValueText = (type: FeatureType, access: FeatureAccess, limit: number | null) => {
  if (access === "Off") return tx("غير متاح", "Not available");
  if (type === "Access") return tx("متاح", "Available");
  if (access === "Unlimited" || limit === null) return tx("بلا حدود", "Unlimited");
  return type === "Usage"
    ? tx(`${formatMoney(limit)} شهريًا`, `${formatMoney(limit)} a month`)
    : tx(`حتى ${formatMoney(limit)}`, `up to ${formatMoney(limit)}`);
};

// "at most 3 per hour, then a 60 min wait"
export const rateLimitText = (feature: Pick<BundleFeature, "rateLimitCount" | "rateLimitWindowMinutes" | "cooldownMinutes">) => {
  if (!feature.rateLimitCount || !feature.rateLimitWindowMinutes) return null;
  const window =
    feature.rateLimitWindowMinutes === 60
      ? tx("ساعة", "hour")
      : tx(`${feature.rateLimitWindowMinutes} دقيقة`, `${feature.rateLimitWindowMinutes} minutes`);
  const wait = feature.cooldownMinutes
    ? tx(`، ثم انتظار ${feature.cooldownMinutes} دقيقة`, `, then a ${feature.cooldownMinutes}-minute wait`)
    : "";
  return tx(`حتى ${feature.rateLimitCount} كل ${window}${wait}`, `up to ${feature.rateLimitCount} per ${window}${wait}`);
};

export const findFeature = (bundle: Bundle | null | undefined, key: string) =>
  bundle?.features.find((f) => f.feature === key);

// --- Customisable plans ("اشتراكك على كيفك") ----------------------------------

export const removableGroups = (bundle: Bundle | null | undefined) =>
  bundle?.customizable ? (bundle.groups ?? []).filter((g) => g.removable && g.discountPercent) : [];

// The price with some main features taken off: add up their discounts,
// ceil(price × (100 − total) / 100), at least 1 EGP below the full price once
// anything is off. The exact amount (with a coupon) comes from preview.
export const customPrice = (bundle: Bundle, off: string[]) => {
  const total = removableGroups(bundle)
    .filter((g) => off.includes(g.group))
    .reduce((sum, g) => sum + (g.discountPercent ?? 0), 0);
  if (total === 0) return bundle.price;
  return Math.min(bundle.price - 1, Math.ceil((bundle.price * (100 - total)) / 100));
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// The price a card shows, the same way checkout's summary does: the plan's
// price after the features taken off (listPrice), minus the coupon. The
// server's preview is the truth; while a new one loads (`fresh` false), the
// same steps are worked out here so nothing jumps the wrong way.
export const pricedPlan = (
  bundle: Bundle,
  off: string[],
  preview: Pick<PurchasePreview, "listPrice" | "discountPercent" | "discountAmount" | "couponError" | "blockedReason" | "operation"> | null | undefined,
  fresh: boolean,
) => {
  const usable = !!preview && !preview.blockedReason && !!preview.operation;
  const listPrice = usable && fresh ? preview.listPrice : customPrice(bundle, off);
  const couponApplies = usable && !preview.couponError && preview.discountAmount > 0;
  const couponSaving = !couponApplies
    ? 0
    : fresh
      ? preview.discountAmount
      : round2((listPrice * preview.discountPercent) / 100);
  return {
    listPrice,
    featuresSaving: round2(bundle.price - listPrice),
    couponSaving,
    couponPercent: couponApplies ? preview.discountPercent : 0,
    price: round2(Math.max(0, listPrice - couponSaving)),
  };
};

// Per month for the big number: exact for a 1-month plan (so it matches
// what's charged), whole pounds for longer terms.
export const perMonthPrice = (price: number, term: number) => (term <= 1 ? price : Math.round(price / term));

// "تبدأ من": everything removable off except the cheapest one to keep.
export const fromPrice = (bundle: Bundle) => {
  const removable = removableGroups(bundle);
  if (removable.length < 2) return null;
  const cheapest = [...removable].sort((a, b) => (a.discountPercent ?? 0) - (b.discountPercent ?? 0))[0];
  return customPrice(
    bundle,
    removable.filter((g) => g !== cheapest).map((g) => g.group),
  );
};

// The groups to send: null when every removable one is kept (= the whole plan).
export const keptGroupsParam = (bundle: Bundle, kept: string[]) => {
  const removable = removableGroups(bundle).map((g) => g.group);
  if (removable.length === 0 || removable.every((g) => kept.includes(g))) return null;
  return removable.filter((g) => kept.includes(g));
};

export const parseGroups = (value: string | null) => (value ? value.split(",").filter(Boolean) : null);

// "15 جلسة شهريًا بدلًا من بلا حدود" — what's left of a feature without its
// main feature.
export const leftOutText = (feature: BundleFeature) => {
  if (!feature.accessIfLeftOut) return null;
  return featureValueText(feature.type, feature.accessIfLeftOut, feature.limitIfLeftOut ?? null);
};

// --- Files ---------------------------------------------------------------------

export const downloadText = (text: string, filename: string, type = "text/csv;charset=utf-8") => {
  // BOM so Excel reads Arabic correctly.
  const blob = new Blob(["﻿", text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// <input type="datetime-local"> ↔ the API's ISO times.
export const toLocalInput = (iso: string | null | undefined) => {
  const date = toUtcDate(iso);
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
