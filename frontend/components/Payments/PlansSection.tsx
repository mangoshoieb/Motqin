"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
import Skeleton from "@/components/ui/Skeleton";
import { useAuth } from "@/app/(public)/context/auth.context";
import { useBundles, useCouponPreviews, useMySubscription } from "@/app/hooks/usePayments";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import {
  AUDIENCES,
  TERM_LABELS,
  TERM_MONTHS,
  type TermMonths,
} from "@/app/constants/payment.constants";
import { audienceForUser, groupPlans, isTeacherAccount, savingPercent, visibleAudiences } from "@/app/lib/payments";
import { BundleAudience } from "@/app/types/payment.types";
import { Segmented } from "@/components/TrackingTables/ui";
import { PlanCard } from "./PlanCard";
import { ComparisonTable } from "./ComparisonTable";
import { CouponBox, type CouponStatus } from "./CouponBox";
import { errorCodeMessage } from "@/app/lib/error-codes";
import { useI18n } from "@/app/hooks/useI18n";

const selectClasses =
  "w-full cursor-pointer rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:border-blue-500";

// Plans for one audience at a time, opening on the account's own; the term
// picker changes every card's price.
// The coupon lives on the page, so the discount announcement above can
// apply one too.
export function PlansSection({ coupon, onCoupon }: { coupon: string; onCoupon: (coupon: string) => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const kind = useAuthKind();
  // A link can ask for an audience (?audience=Mentor from a plan-limit
  // prompt); otherwise the account's own, until the user picks one (the
  // user loads after the first render).
  const searchParams = useSearchParams();
  const allowed = visibleAudiences(user);
  const tabs = AUDIENCES.filter((a) => allowed.includes(a.value));
  const requested = AUDIENCES.find((a) => a.value === searchParams.get("audience"))?.value ?? null;
  const [picked, setAudience] = useState<BundleAudience | null>(requested);
  // A tab this account doesn't see (an old link, or before the user loads)
  // falls back to the account's own plans.
  const own = audienceForUser(user);
  const audience = picked && allowed.includes(picked) ? picked : allowed.includes(own) ? own : allowed[0];
  const [term, setTerm] = useState<TermMonths>(6);
  const { data: bundles, isLoading } = useBundles(audience);
  const { data: subscription } = useMySubscription(kind !== "none");

  const { free, tiers } = groupPlans(bundles ?? []);
  // Teacher plans are for teacher accounts; the server refuses anyone else.
  const teacherLocked = audience === "Teacher" && kind !== "none" && !isTeacherAccount(user);
  const current = subscription?.current;
  const currentId = current?.bundleId;
  // A paid plan still running: only upgrades can be bought until it ends.
  // In its grace days (ended, features kept 3 days) anything can be bought.
  const planRunning = current?.kind === "Paid" && current.status === "Active" && !current.inGrace;
  const inGrace = !!current?.inGrace;

  // The coupon on each plan shown: the field says whether any takes it; each
  // card shows its own saving or why not.
  const shownIds = tiers.map((t) => t.terms[term]?.id).filter((id): id is number => !!id);
  const couponPreviews = useCouponPreviews(shownIds, coupon, kind === "user" && !teacherLocked);
  const couponStatus: CouponStatus = (() => {
    const results = couponPreviews.map((q) => q.data).filter((p) => !!p);
    const accepted = results.filter((p) => !p.couponError && !p.blockedReason && p.discountAmount > 0).length;
    const firstError = results.find((p) => p.couponError)?.couponError;
    return {
      checking: !!coupon && couponPreviews.some((q) => q.isLoading),
      accepted,
      error: accepted === 0 && results.length > 0 ? (firstError ? errorCodeMessage(firstError) ?? t("الكوبون غير صالح", "The coupon isn't valid") : t("الكوبون لا ينطبق على هذه الباقات", "The coupon doesn't apply to these plans")) : null,
    };
  })();

  // The best saving each term offers, for the picker's labels.
  const bestSaving = (months: TermMonths) =>
    Math.max(0, ...tiers.map((t) => (t.terms[months] ? savingPercent(t.terms[months]!.price, t.terms[1]?.price, months) : 0)));

  return (
    <div>
      <div id="plans" className="mx-auto flex max-w-6xl scroll-mt-6 flex-col gap-5">
        <Segmented<BundleAudience>
          value={audience}
          onChange={setAudience}
          options={tabs}
          className="mx-auto w-full max-w-md"
        />
        {/* One line: the coupon at the right edge, the term in the middle
            (an empty last column on the left keeps the term centred). On
            phones the term comes first. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-start">
          <div className="flex flex-col gap-2 sm:order-2">
            <label htmlFor="term" className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t("مدة الاشتراك", "Subscription length")}
            </label>
            <select
              id="term"
              value={term}
              onChange={(e) => setTerm(Number(e.target.value) as TermMonths)}
              className={selectClasses}
            >
              {TERM_MONTHS.map((months) => {
                const saving = bestSaving(months);
                return (
                  <option key={months} value={months}>
                    {TERM_LABELS[months]}
                    {saving > 0 ? t(` — وفّر حتى ${saving}٪`, ` — save up to ${saving}%`) : ""}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="sm:order-1 ltr:sm:order-3">
          <CouponBox
            // Remounts on a coupon applied from outside (the announcement),
            // so the field shows it.
            key={coupon}
            applied={coupon}
            onApply={onCoupon}
            disabled={kind !== "user"}
            status={couponStatus}
          />
          </div>
          <div className="hidden sm:order-3 ltr:sm:order-1 sm:block" aria-hidden />
        </div>
      </div>

      {teacherLocked && (
        <p className="mx-auto mt-6 flex max-w-2xl items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <Info size={18} className="mt-0.5 shrink-0" />
          {t("باقات المدرسين متاحة لحسابات المدرسين فقط. إذا كنت مدرسًا تواصل مع الدعم لتفعيل حساب المدرس.", "Teacher plans are for teacher accounts only. If you're a teacher, contact support to activate a teacher account.")}
        </p>
      )}

      <div className="mx-auto mt-12 grid max-w-6xl grid-cols-1 items-start gap-6 md:grid-cols-3">
        {isLoading
          ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-[30rem] rounded-3xl" />)
          : tiers.map(({ tier, terms }, index) => {
              const bundle = terms[term];
              if (!bundle) return null;
              return (
                <PlanCard
                  // By position, so switching audience counts the prices
                  // from the previous cards instead of redrawing them.
                  key={index}
                  tier={tier}
                  bundle={bundle}
                  monthly={terms[1]}
                  term={term}
                  audience={audience}
                  isCurrent={bundle.id === currentId}
                  currentGroups={subscription?.current.groups}
                  buyDisabled={teacherLocked}
                  coupon={coupon}
                  planRunning={planRunning}
                  inGrace={inGrace}
                />
              );
            })}
      </div>

      {!isLoading && tiers.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl">
          <h2 className="mb-1 text-xl font-bold text-zinc-900 dark:text-zinc-100">{t("مقارنة كل المزايا", "Compare all features")}</h2>
          <p className="mb-4 text-sm text-zinc-500">
            {t("الحدود الشهرية تتجدد كل شهر من بداية اشتراكك، والحدود العامة (مثل عدد المواد) لا تتجدد.", "Monthly limits renew every month from the start of your subscription; overall limits (like the number of subjects) don't renew.")}
          </p>
          <ComparisonTable free={free} tiers={tiers} term={term} />
        </section>
      )}
    </div>
  );
}
