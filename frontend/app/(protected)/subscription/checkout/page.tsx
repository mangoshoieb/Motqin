"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  SlidersHorizontal,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import Skeleton from "@/components/ui/Skeleton";
import { getApiErrorMessage, getCodedApiError } from "@/app/lib/api-error";
import { errorCodeMessage } from "@/app/lib/error-codes";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { useBundle, useBundles, usePurchase, usePurchasePreview } from "@/app/hooks/usePayments";
import {
  AUDIENCE_LABELS,
  HIGHLIGHTED_TIERS,
  OPERATION_META,
  RECHARGE_MIN,
  TERM_EVERY,
  TIER_META,
  type TermMonths,
} from "@/app/constants/payment.constants";
import {
  perMonthPrice,
  pricedPlan,
  durationLabel,
  formatDay,
  formatEgp,
  formatMoney,
  keptGroupsParam,
  parseGroups,
  removableGroups,
  termOf,
  tierOf,
} from "@/app/lib/payments";
import { PurchaseResult } from "@/app/types/payment.types";
import { KeptGroups } from "@/components/Payments/BillingBits";
import { TopUpDialog } from "@/components/Payments/TopUpDialog";
import { AnimatedMoney } from "@/components/Payments/AnimatedMoney";
import { MobilePriceBar } from "@/components/Payments/MobilePriceBar";
import { GroupCard, visibleGroups } from "@/components/Payments/PlanGroups";
import { SubscriptionSuccess } from "@/components/Payments/SubscriptionSuccess";
import { inputClass, primaryButton, secondaryButton } from "@/components/TrackingTables/ui";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

// Coupons are stored without dashes or spaces, in capitals.
const normalizeCoupon = (text: string) => text.replace(/[\s-]+/g, "").toUpperCase();

const CheckoutContent = () => {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const bundleId = Number(searchParams.get("bundleId")) || null;
  const registered = useAuthKind() === "user";

  const { data: bundle, isLoading: bundleLoading, error: bundleError } = useBundle(bundleId);
  const { data: audienceBundles } = useBundles(bundle?.audience ?? "Student");

  // The main features taken off — chosen right here with the switches (this
  // page is also the plan builder). It starts from ?groups= (the features a
  // plan card kept); null until the student changes something.
  const urlGroups = parseGroups(searchParams.get("groups"));
  const [dropped, setDropped] = useState<string[] | null>(null);
  const removable = removableGroups(bundle).map((g) => g.group);
  const off = dropped ?? (urlGroups ? removable.filter((g) => !urlGroups.includes(g)) : []);
  const kept = removable.filter((g) => !off.includes(g));
  // What goes to preview/purchase: null = the whole plan.
  const groups = bundle ? keptGroupsParam(bundle, kept) : urlGroups;
  const toggleGroup = (group: string, on: boolean) =>
    setDropped(on ? off.filter((g) => g !== group) : [...off, group]);
  // A coupon applied on the plans page comes along as ?coupon=.
  const linkedCoupon = normalizeCoupon(searchParams.get("coupon") ?? "");
  const [couponInput, setCouponInput] = useState(linkedCoupon);
  const [coupon, setCoupon] = useState(linkedCoupon);
  const {
    data: groupsPreview,
    isFetching: groupsPreviewing,
    isPlaceholderData: groupsStale,
    refetch: refetchGroupsPreview,
  } = usePurchasePreview(bundleId, coupon, groups, registered && !!bundle);
  // A whole-plan coupon with features taken off: every main feature goes back
  // on (the switches lock) and the whole plan is priced with the coupon.
  // Removing the coupon unlocks them with the earlier choice.
  const wholeForCoupon = !!coupon && !!groups && groupsPreview?.couponError === "coupon_not_for_customized";
  const {
    data: wholePreview,
    isFetching: wholePreviewing,
    isPlaceholderData: wholeStale,
    refetch: refetchWholePreview,
  } = usePurchasePreview(bundleId, coupon, null, registered && !!bundle && wholeForCoupon);
  const preview = wholeForCoupon ? wholePreview : groupsPreview;
  const previewing = groupsPreviewing || (wholeForCoupon && wholePreviewing);
  const refetchPreview = () => {
    void refetchGroupsPreview();
    if (wholeForCoupon) void refetchWholePreview();
  };
  const effectiveOff = wholeForCoupon ? [] : off;
  const sendGroups = wholeForCoupon ? null : groups;
  const purchase = usePurchase();
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [topUp, setTopUp] = useState<number | null>(null);

  if (!bundleId || bundleError) {
    return (
      <Shell>
        <div className="mx-auto max-w-md rounded-3xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("هذه الباقة غير متاحة", "This plan isn't available")}</h2>
          <p className="mt-1 text-sm text-zinc-500">{t("ربما توقف بيعها أو الرابط غير صحيح.", "It may have stopped selling, or the link is wrong.")}</p>
          <Link href="/subscription" className={cn(primaryButton, "mt-5")}>
            {t("عرض الباقات", "See plans")}
          </Link>
        </div>
      </Shell>
    );
  }

  if (bundleLoading || !bundle) {
    return (
      <Shell>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Skeleton className="h-96 rounded-3xl lg:col-span-2" />
          <Skeleton className="h-96 rounded-3xl lg:col-span-3" />
        </div>
      </Shell>
    );
  }

  const tier = tierOf(bundle);
  const meta = tier ? TIER_META[tier] : undefined;
  const planTitle = t(meta?.name ?? bundle.title, bundle.titleEn?.trim() || meta?.name || bundle.title);
  const highlighted = tier ? HIGHLIGHTED_TIERS.includes(tier) : false;
  const term = termOf(bundle) ?? 1;
  // The plan lists all 20 features; show its own audience's, as the list does.
  const ownKeys = new Set(audienceBundles?.find((b) => b.kind === "Free")?.features.map((f) => f.feature) ?? []);
  const planGroups = visibleGroups(bundle, ownKeys);
  const customisable = removable.length > 1;
  // The details card shows the same price as the summary: after the features
  // taken off and the coupon (the upgrade credit is a one-off, so it stays
  // in the summary only).
  const { price: planPrice } = pricedPlan(bundle, effectiveOff, preview, wholeForCoupon ? !wholeStale : !groupsStale);

  const couponError = preview?.couponError ? errorCodeMessage(preview.couponError) ?? preview.couponError : null;
  // Nothing can be bought (a running plan and not an upgrade, a teacher plan…):
  // the prices come back as 0, so only the reason is shown.
  const blocked = preview?.blockedReason ? errorCodeMessage(preview.blockedReason) ?? preview.blockedReason : null;
  const short = preview ? Math.max(0, preview.amountDue - preview.walletBalance) : 0;
  const rechargeAmount = Math.max(RECHARGE_MIN, preview?.suggestedRechargeAmount || Math.ceil(short));
  // An upgrade charges only the difference for the days left.
  const credit = preview?.operation
    ? Math.max(0, Math.round((preview.listPrice - preview.discountAmount - preview.amountDue) * 100) / 100)
    : 0;
  const operation = preview?.operation ? OPERATION_META[preview.operation] : null;

  const buy = () => {
    // A coupon the preview refused keeps the button off until it's removed
    // or changed — buying would otherwise drop it and charge full price.
    if (!preview || blocked || preview.couponError) return;
    setError(null);
    purchase.mutate(
      { bundleId: bundle.id, coupon: coupon || null, groups: sendGroups },
      {
        onSuccess: (done) => {
          setResult(done);
          // The confirmation replaces the page; show it from the top.
          window.scrollTo({ top: 0, behavior: "smooth" });
          toastSuccess("تم تفعيل باقتك", "Your plan is active");
        },
        onError: (err) => {
          const coded = getCodedApiError<{ walletBalance?: number; amountDue?: number }>(err);
          if (coded?.code === "insufficient_balance" && coded.details?.amountDue !== undefined) {
            const missing = coded.details.amountDue - (coded.details.walletBalance ?? 0);
            setTopUp(Math.max(RECHARGE_MIN, Math.ceil(missing)));
          }
          // Nothing was charged. Something changed since the preview (a
          // coupon ran out, say): show the new state.
          refetchPreview();
          setError(getApiErrorMessage(err));
        },
      },
    );
  };

  if (result) {
    return (
      <Shell>
        <SubscriptionSuccess result={result} bundle={bundle} />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
        {/* Order summary */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("ملخص الطلب", "Order summary")}</h2>

            <dl className="mt-6 flex flex-col gap-4 text-sm">
              <Row label={t("الخطة", "Plan")} value={planTitle} />
              {bundle.audience && <Row label={t("الفئة", "Audience")} value={AUDIENCE_LABELS[bundle.audience]} />}
              <Row label={t("مدة الاشتراك", "Subscription length")} value={durationLabel(bundle)} />
              {operation && <Row label={t("العملية", "Operation")} value={operation.label} />}
              {preview?.startsAt && (
                <Row label={t("الفترة", "Period")} value={`${formatDay(preview.startsAt)} — ${formatDay(preview.endsAt)}`} />
              )}
            </dl>

            {operation && <p className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">{operation.hint}</p>}

            {customisable && (
              <div className="mt-4">
                {sendGroups ? (
                  <KeptGroups groups={sendGroups} />
                ) : (
                  <span className="text-xs text-zinc-500">{t("الباقة كاملة بكل مميزاتها", "The full plan with all its features")}</span>
                )}
              </div>
            )}

            {/* Coupon */}
            {registered && !blocked && (
              <div className="mt-6">
                {coupon && !preview?.couponError && preview && preview.discountPercent > 0 ? (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <Tag size={16} />
                    <span className="flex-1">
                      {t("كوبون", "Coupon")} <b dir="ltr">{coupon}</b> · {t("خصم", "discount")} {preview.discountPercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCoupon("");
                        setCouponInput("");
                      }}
                      aria-label={t("إزالة الكوبون", "Remove coupon")}
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setCoupon(normalizeCoupon(couponInput));
                    }}
                  >
                    <input
                      dir="ltr"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={t("كود الخصم", "Discount code")}
                      className={cn(inputClass, "py-2 text-center uppercase")}
                    />
                    <button type="submit" disabled={!couponInput.trim() || previewing} className={cn(secondaryButton, "shrink-0 py-2")}>
                      {t("تطبيق", "Apply")}
                    </button>
                  </form>
                )}
                {coupon && couponError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {couponError} — {t("أزل الكوبون أو غيّره لإتمام الشراء.", "remove or change the coupon to complete the purchase.")}
                  </p>
                )}
                {wholeForCoupon && (
                  <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-400">
                    {t("هذا الكوبون للباقة كاملة، فأعدنا كل المميزات. أزل الكوبون لتعديلها.", "This coupon is for the full plan, so we brought back every feature. Remove the coupon to change them.")}
                  </p>
                )}
              </div>
            )}

            {registered && !blocked ? (
              preview ? (
                <dl className="mt-6 flex flex-col gap-3 text-sm">
                  <div className="h-px bg-zinc-200 dark:bg-zinc-800" />
                  <Row
                    label={t("السعر", "Price")}
                    value={<AnimatedMoney value={preview.operation ? preview.fullPrice ?? preview.listPrice : bundle.price} suffix={t(" ج.م", " EGP")} />}
                    strike={preview.discountAmount > 0 || credit > 0 || (preview.featuresDiscount ?? 0) > 0}
                  />
                  {(preview.featuresDiscount ?? 0) > 0 && (
                    <Row
                      label={t(`خصم المميزات المحذوفة (${preview.featuresDiscountPercent ?? 0}%)`, `Removed features discount (${preview.featuresDiscountPercent ?? 0}%)`)}
                      value={<>- <AnimatedMoney value={preview.featuresDiscount!} suffix={t(" ج.م", " EGP")} /></>}
                      tone="good"
                    />
                  )}
                  {preview.discountAmount > 0 && (
                    <Row label={t(`الخصم (${preview.discountPercent}%)`, `Discount (${preview.discountPercent}%)`)} value={<>- <AnimatedMoney value={preview.discountAmount} suffix={t(" ج.م", " EGP")} /></>} tone="good" />
                  )}
                  {credit > 0 && (
                    <Row label={t("رصيد الأيام المتبقية من باقتك", "Credit for the days left on your plan")} value={<>- <AnimatedMoney value={credit} suffix={t(" ج.م", " EGP")} /></>} tone="good" />
                  )}
                  <div className="h-px bg-zinc-200 dark:bg-zinc-800" />
                  <div className="flex items-center justify-between text-base">
                    <dt className="font-bold text-zinc-900 dark:text-zinc-100">{t("المطلوب دفعه", "Amount due")}</dt>
                    <dd className="text-xl font-extrabold tabular-nums text-blue-950 dark:text-blue-100">
                      <AnimatedMoney value={preview.amountDue} suffix={t(" ج.م", " EGP")} />
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-zinc-500">
                    <dt className="flex items-center gap-1.5">
                      <Wallet size={14} /> {t("رصيد المحفظة", "Wallet balance")}
                    </dt>
                    <dd className="tabular-nums">{formatEgp(preview.walletBalance)}</dd>
                  </div>
                  {short > 0 && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">{t(`ينقصك ${formatEgp(short)} لإتمام الشراء.`, `You need ${formatEgp(short)} more to complete the purchase.`)}</p>
                  )}
                </dl>
              ) : (
                <Skeleton className="mt-6 h-32" />
              )
            ) : null}

            {blocked && (
              <div className="mt-6">
                <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {blocked}
                </p>
                <Link href="/subscription" className={cn(secondaryButton, "mt-4 w-full")}>
                  {t("الرجوع إلى الباقات", "Back to plans")}
                </Link>
              </div>
            )}
            {error && <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">{error}</p>}

            {!registered ? (
              <div className="mt-6 rounded-2xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">
                <p>{t("أنشئ حسابك أولاً لتشترك. كل ما أنجزته كزائر ينتقل معك.", "Create your account first to subscribe. Everything you did as a guest comes with you.")}</p>
                <Link href="/sign-up" className={cn(primaryButton, "mt-3 w-full")}>
                  {t("إنشاء حساب", "Sign up")}
                </Link>
              </div>
            ) : blocked ? null : short > 0 ? (
              <button
                type="button"
                onClick={() => setTopUp(rechargeAmount)}
                className="mt-8 w-full rounded-full bg-blue-950 py-3 font-semibold text-white transition hover:bg-blue-900 dark:bg-blue-100 dark:text-blue-950 dark:hover:bg-white"
              >
                {t(`اشحن ${formatMoney(rechargeAmount)} ج.م`, `Top up EGP ${formatMoney(rechargeAmount)}`)}
              </button>
            ) : (
              <button
                type="button"
                onClick={buy}
                disabled={!preview || !!preview.couponError || purchase.isPending || previewing}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-blue-950 py-3 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-100 dark:text-blue-950 dark:hover:bg-white"
              >
                {purchase.isPending && <Loader2 size={16} className="animate-spin" />}
                {preview && preview.amountDue === 0 ? t("تفعيل الباقة", "Activate plan") : `${t("تأكيد الدفع", "Confirm payment")}${preview ? ` · ${formatEgp(preview.amountDue)}` : ""}`}
              </button>
            )}
          </div>

        </div>

        {/* Plan details — also the plan builder: a switch on each main
            feature the plan can drop; the price on the left follows it. */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          <div
            className={cn(
              "relative rounded-3xl border p-8",
              highlighted
                ? "border-blue-900 bg-blue-950 text-white dark:border-blue-800 dark:bg-blue-900"
                : "border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100",
            )}
          >
            {highlighted && (
              <span className="absolute -top-3 start-6 rounded-full bg-amber-400 dark:bg-amber-600 px-3 py-1 text-xs font-bold text-zinc-900">
                {t("الأكثر طلباً", "Most popular")}
              </span>
            )}
            <h2 className="text-xl font-bold">{t(`تفاصيل خطة ${planTitle}`, `${planTitle} plan details`)}</h2>
            <p className={cn("mt-1 text-sm", highlighted ? "text-blue-200" : "text-zinc-500 dark:text-zinc-400")}>
              {t(meta?.tagline ?? bundle.description ?? "", bundle.descriptionEn?.trim() || meta?.tagline || bundle.description || "")}
            </p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="text-3xl font-extrabold tabular-nums">
                <AnimatedMoney value={perMonthPrice(planPrice, term)} />
              </span>
              <span className="text-sm">{t("ج.م / شهرياً", "EGP / month")}</span>
              {planPrice < bundle.price && (
                <span className={cn("ms-2 text-sm line-through", highlighted ? "text-blue-300" : "text-zinc-400")}>
                  <AnimatedMoney value={perMonthPrice(bundle.price, term)} />
                </span>
              )}
            </div>
            {term > 1 && (
              <p className={cn("mt-1 text-xs", highlighted ? "text-blue-200" : "text-zinc-500 dark:text-zinc-400")}>
                {t("يُدفع", "Paid")} <AnimatedMoney value={planPrice} /> {t("ج.م", "EGP")} {TERM_EVERY[term as TermMonths]}
              </p>
            )}
            {customisable && (
              <p
                className={cn(
                  "mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold",
                  highlighted ? "bg-white/15 text-white" : "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
                )}
              >
                <SlidersHorizontal size={15} /> {t("اشتراكك على كيفك: أوقف ما لا تحتاجه من المميزات وادفع أقل", "Your plan, your way: turn off features you don't need and pay less")}
              </p>
            )}
          </div>

          {planGroups.map((group) => {
            const canRemove = customisable && removable.includes(group.group);
            const isOn = !effectiveOff.includes(group.group);
            return (
              <GroupCard
                key={group.group}
                group={group}
                canRemove={canRemove}
                isOn={isOn}
                // The last main feature can't be switched off.
                // Locked while a whole-plan coupon is applied.
                isLast={wholeForCoupon || (isOn && canRemove && kept.length === 1)}
                onToggle={(on) => toggleGroup(group.group, on)}
              />
            );
          })}
        </div>
      </div>

      {/* Phones: what's due and the next step stay in reach below the plan details. */}
      {registered && preview && !blocked && (
        <>
          <div className="h-24 lg:hidden" />
          <MobilePriceBar
            price={<AnimatedMoney value={preview.amountDue} suffix={t(" ج.م", " EGP")} />}
            note={short > 0 ? t(`ينقصك ${formatEgp(short)}`, `${formatEgp(short)} short`) : t(`رصيدك ${formatEgp(preview.walletBalance)}`, `Balance ${formatEgp(preview.walletBalance)}`)}
            warn={short > 0}
            action={
              short > 0 ? (
                <button
                  type="button"
                  onClick={() => setTopUp(rechargeAmount)}
                  className="rounded-full bg-blue-950 px-6 py-3 font-semibold text-white dark:bg-blue-100 dark:text-blue-950"
                >
                  {t("اشحن المحفظة", "Top up wallet")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={buy}
                  disabled={!!preview.couponError || purchase.isPending || previewing}
                  className="flex items-center gap-2 rounded-full bg-blue-950 px-6 py-3 font-semibold text-white disabled:opacity-50 dark:bg-blue-100 dark:text-blue-950"
                >
                  {purchase.isPending && <Loader2 size={16} className="animate-spin" />}
                  {preview.amountDue === 0 ? t("تفعيل الباقة", "Activate plan") : t("ادفع", "Pay")}
                </button>
              )
            }
          />
        </>
      )}

      {/* A top-up that went through: preview again, so the summary shows
          the confirm button without a reload. */}
      {topUp !== null && (
        <TopUpDialog
          initialAmount={topUp}
          onClose={() => setTopUp(null)}
          onPaid={() => {
            setError(null);
            refetchPreview();
          }}
        />
      )}
    </Shell>
  );
};

function Row({ label, value, strike, tone }: { label: string; value: React.ReactNode; strike?: boolean; tone?: "good" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={cn("text-zinc-500 dark:text-zinc-400", tone === "good" && "text-emerald-600 dark:text-emerald-400")}>{label}</dt>
      <dd
        className={cn(
          "text-end font-semibold text-zinc-900 dark:text-zinc-100",
          strike && "text-zinc-400 line-through dark:text-zinc-500",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-100 px-6 py-12 sm:px-10 dark:bg-zinc-950">
      <div className="mx-auto mb-8 max-w-5xl">
        <Link
          href="/subscription"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition hover:text-blue-950 dark:text-zinc-400 dark:hover:text-blue-100"
        >
          <ArrowRight className="size-4" />
          {tx("الرجوع لاختيار خطة أخرى", "Back to choose another plan")}
        </Link>
        <h1 className="mt-4 text-3xl font-extrabold text-blue-950 sm:text-4xl dark:text-blue-100">{tx("ملخص الدفع", "Payment summary")}</h1>
        <p className="mt-2 text-zinc-500 dark:text-zinc-400">{tx("راجع تفاصيل اشتراكك قبل إتمام عملية الدفع", "Check your subscription details before completing the payment")}</p>
      </div>
      <div className="mx-auto max-w-5xl">{children}</div>
    </div>
  );
}

const CheckoutPage = () => (
  <Suspense fallback={null}>
    <CheckoutContent />
  </Suspense>
);

export default CheckoutPage;
