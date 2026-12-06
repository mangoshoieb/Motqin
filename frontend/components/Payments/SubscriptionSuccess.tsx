"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, Sparkles } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { OPERATION_META } from "@/app/constants/payment.constants";
import { bundleName, formatDay, formatEgp } from "@/app/lib/payments";
import { Bundle, PurchaseOperation, PurchaseResult } from "@/app/types/payment.types";
import { KeptGroups } from "./BillingBits";
import { primaryButton, secondaryButton } from "@/components/TrackingTables/ui";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

const TITLES: Record<PurchaseOperation, string> = {
  get Purchase() { return tx("تم الاشتراك بنجاح", "Subscribed"); },
  get Renewal() { return tx("تم التجديد بنجاح", "Renewed"); },
  get Upgrade() { return tx("تمت الترقية بنجاح", "Upgraded"); },
};

// After a purchase: what was bought, until when, what was paid and what's
// left in the wallet — all from the purchase response, with no extra call.
// Every purchase starts at once (purchase, renewal or upgrade).
export function SubscriptionSuccess({ result, bundle }: { result: PurchaseResult; bundle: Bundle }) {
  const { t } = useI18n();
  const sub = result.subscription;
  const name = bundleName(bundle);

  const rows: { label: string; value: React.ReactNode; tone?: "good" | "strong" }[] = [
    { label: t("الباقة", "Plan"), value: name },
    { label: t("العملية", "Operation"), value: OPERATION_META[result.operation]?.label ?? result.operation },
    { label: t("الحالة", "Status"), value: t("مفعّلة الآن", "Active now"), tone: "good" },
    { label: t("الفترة", "Period"), value: `${formatDay(sub.startDate)} — ${formatDay(sub.endDate)}` },
  ];
  if (sub.listPrice > 0) rows.push({ label: t("سعر الباقة", "Plan price"), value: formatEgp(sub.listPrice) });
  if (sub.discountAmount > 0) {
    rows.push({
      label: sub.couponCode ? t(`الخصم (كوبون ${sub.couponCode})`, `Discount (coupon ${sub.couponCode})`) : t("الخصم", "Discount"),
      value: `- ${formatEgp(sub.discountAmount)}`,
      tone: "good",
    });
  }
  rows.push({ label: t("المدفوع من المحفظة", "Paid from the wallet"), value: formatEgp(result.amountCharged), tone: "strong" });
  rows.push({ label: t("رصيدك الآن", "Your balance now"), value: formatEgp(result.walletBalance) });

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="mx-auto max-w-lg overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="relative bg-gradient-to-br from-emerald-500 to-teal-600 px-8 py-8 text-center text-white dark:from-emerald-700 dark:to-teal-800">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
          className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/20 backdrop-blur"
        >
          <CheckCircle2 size={34} />
        </motion.div>
        <h2 className="mt-4 text-2xl font-extrabold">{TITLES[result.operation] ?? t("تم بنجاح", "Done")}</h2>
        <p className="mt-1 text-sm text-emerald-50">
          {t(`استمتع بمزايا ${name} حتى ${formatDay(sub.endDate)}.`, `Enjoy ${name} until ${formatDay(sub.endDate)}.`)}
        </p>
        <Sparkles size={18} className="absolute top-5 end-6 opacity-60" />
      </div>

      <div className="px-8 py-6">
        <dl className="flex flex-col gap-3 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500 dark:text-zinc-400">{row.label}</dt>
              <dd
                className={cn(
                  "text-end font-semibold tabular-nums text-zinc-900 dark:text-zinc-100",
                  row.tone === "good" && "text-emerald-600 dark:text-emerald-400",
                  row.tone === "strong" && "text-lg font-extrabold text-blue-950 dark:text-blue-100",
                )}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        {sub.groups?.length ? (
          <KeptGroups groups={sub.groups} className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800" />
        ) : null}

        <p className="mt-4 text-xs text-zinc-400">{t("رقم الاشتراك", "Subscription no.")} {sub.id}</p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link href="/settings/billing/limits" className={cn(primaryButton, "flex-1")}>
            {t("حدود باقتي", "My plan limits")}
          </Link>
          <Link href="/settings/billing/transactions" className={cn(secondaryButton, "flex-1")}>
            {t("الإيصال وسجل المعاملات", "Receipt and transactions")}
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
