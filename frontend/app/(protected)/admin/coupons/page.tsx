"use client";

import { useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight, Copy, Layers, MoreHorizontal, Pencil, Plus, Power, Ticket, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import Skeleton from "@/components/ui/Skeleton";
import { toastApiError } from "@/app/lib/api-error";
import { COUPONS_PAGE_SIZE } from "@/app/constants/payment.constants";
import { formatDay } from "@/app/lib/payments";
import { formatMoment } from "@/app/lib/date";
import { useAdminCoupons, useAdminPartners, useSaveCoupon } from "@/app/hooks/useAdminPayments";
import { Coupon } from "@/app/types/payment.types";
import { AdminHeader, Chip } from "@/components/Admin/AdminHeader";
import { BatchDialog, CouponDialog, UsageDialog } from "@/components/Admin/CouponDialogs";
import { Dropdown, Segmented, ghostButton, inputClass, primaryButton, secondaryButton } from "@/components/TrackingTables/ui";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

type ActiveFilter = "all" | "active" | "inactive";

type DialogState =
  | { kind: "coupon"; coupon?: Coupon }
  | { kind: "batch" }
  | { kind: "usage"; usage: "coupon" | "batch"; id: number; title: string }
  | null;

export default function AdminCouponsPage() {
  const { t } = useI18n();
  const [active, setActive] = useState<ActiveFilter>("all");
  const [partnerId, setPartnerId] = useState("");
  const [batchId, setBatchId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<DialogState>(null);
  const { data: partners = [] } = useAdminPartners();
  const save = useSaveCoupon();

  const { data, isLoading, isFetching } = useAdminCoupons({
    ...(active !== "all" ? { active: active === "active" } : {}),
    ...(partnerId ? { partnerId: Number(partnerId) } : {}),
    ...(batchId ? { batchId } : {}),
    page,
    pageSize: COUPONS_PAGE_SIZE,
  });
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / COUPONS_PAGE_SIZE));

  // Turning a coupon off means sending its current values with isActive flipped.
  const toggle = (coupon: Coupon) =>
    save.mutate(
      {
        id: coupon.id,
        body: {
          discountPercent: coupon.discountPercent,
          maxRedemptions: coupon.maxRedemptions,
          validFrom: coupon.validFrom,
          validUntil: coupon.validUntil,
          firstPurchaseOnly: coupon.firstPurchaseOnly,
          isActive: !coupon.isActive,
          partnerId: coupon.partnerId,
          bundleIds: coupon.bundleIds,
          // Left out, it would go back to true.
          allowOnCustomized: coupon.allowOnCustomized ?? true,
        },
      },
      {
        onSuccess: () =>
          coupon.isActive ? toastSuccess("تم إيقاف الكوبون", "Coupon turned off") : toastSuccess("تم تفعيل الكوبون", "Coupon turned on"),
        onError: (error) => toastApiError(t("تعذر تغيير حالة الكوبون", "Couldn't change the coupon status"), error),
      },
    );

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toastSuccess("تم نسخ الكود", "Code copied");
    } catch {
      toast.error(t("تعذر النسخ", "Couldn't copy"));
    }
  };

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <div>
      <AdminHeader
        title={t("الكوبونات والقسائم", "Coupons and vouchers")}
        subtitle={t("الأكواد تُحفظ بدون شرطات ومسافات وبحروف كبيرة. لا يُحذف شيء؛ أوقف الكوبون بدلًا من ذلك.", "Codes are saved without dashes or spaces, in capital letters. Nothing is deleted; turn the coupon off instead.")}
        actions={
          <>
            <button type="button" onClick={() => setDialog({ kind: "batch" })} className={secondaryButton}>
              <Layers size={17} /> {t("دفعة قسائم", "Voucher batch")}
            </button>
            <button type="button" onClick={() => setDialog({ kind: "coupon" })} className={primaryButton}>
              <Plus size={17} /> {t("كوبون جديد", "New coupon")}
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented<ActiveFilter>
          value={active}
          onChange={resetPage(setActive)}
          options={[
            { value: "all", label: t("الكل", "All") },
            { value: "active", label: t("المفعّلة", "Active") },
            { value: "inactive", label: t("الموقوفة", "Off") },
          ]}
        />
        <select value={partnerId} onChange={(e) => resetPage(setPartnerId)(e.target.value)} className={cn(inputClass, "w-auto py-2")}>
          <option value="">{t("كل الشركاء", "All partners")}</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {batchId && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 py-1 pe-1 ps-3 text-xs font-semibold text-blue-800 dark:bg-blue-500/15 dark:text-blue-300">
            {t("قسائم الدفعة", "Batch vouchers")} #{batchId}
            <button
              type="button"
              onClick={() => setDialog({ kind: "usage", usage: "batch", id: batchId, title: t(`استخدام الدفعة #${batchId}`, `Batch #${batchId} usage`) })}
              className="rounded-full px-2 py-0.5 hover:bg-black/10"
            >
              {t("الاستخدام", "Usage")}
            </button>
            <button type="button" aria-label={t("إلغاء التصفية", "Clear filter")} onClick={() => resetPage(setBatchId)(null)} className="rounded-full p-0.5 hover:bg-black/10">
              <X size={13} />
            </button>
          </span>
        )}
      </div>

      <div className={cn("overflow-x-auto rounded-3xl border border-zinc-200 bg-white transition-opacity dark:border-zinc-800 dark:bg-zinc-900", isFetching && !isLoading && "opacity-70")}>
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-zinc-800">
              <th className="px-5 py-3 text-start font-semibold">{t("الكود", "Code")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("الخصم", "Discount")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("الاستخدام", "Usage")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("الصلاحية", "Validity")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("ينطبق على", "Applies to")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("الحالة", "Status")}</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {isLoading &&
              [0, 1, 2, 3].map((i) => (
                <tr key={i}>
                  <td colSpan={7} className="px-5 py-3">
                    <Skeleton className="h-6" />
                  </td>
                </tr>
              ))}
            {data?.items.map((c) => {
              const partner = partners.find((p) => p.id === c.partnerId);
              return (
                <tr key={c.id} className={cn(!c.isActive && "opacity-60")}>
                  <td className="px-5 py-3">
                    <button type="button" onClick={() => void copy(c.code)} className="group flex items-center gap-1.5 font-mono text-sm font-bold" dir="ltr">
                      {c.code}
                      <Copy size={13} className="text-zinc-300 group-hover:text-zinc-600" />
                    </button>
                    {partner && <p className="text-xs text-zinc-500">{partner.name}</p>}
                    <p className="text-[11px] text-zinc-400">{t("أُنشئ", "Created")} {formatMoment(c.createdAt, "shortDate")}</p>
                  </td>
                  <td className="px-3 py-3 font-bold tabular-nums">{c.discountPercent}%</td>
                  <td dir="ltr" className="px-3 py-3 text-end tabular-nums text-zinc-600 dark:text-zinc-300">
                    {c.redemptionCount}
                    {c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}
                  </td>
                  <td className="px-3 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                    {c.validFrom || c.validUntil
                      ? `${c.validFrom ? formatDay(c.validFrom) : t("الآن", "Now")} — ${c.validUntil ? formatDay(c.validUntil) : t("بلا نهاية", "No end")}`
                      : t("دائمًا", "Always")}
                  </td>
                  <td className="px-3 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                    {c.bundleIds.length ? t(`${c.bundleIds.length} باقة`, `${c.bundleIds.length} plans`) : t("كل الباقات", "All plans")}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.isActive ? <Chip tone="green">{t("مفعّل", "On")}</Chip> : <Chip>{t("موقوف", "Off")}</Chip>}
                      {c.firstPurchaseOnly && <Chip tone="blue">{t("أول شراء", "First purchase")}</Chip>}
                      {c.allowOnCustomized === false && <Chip tone="rose">{t("ليس للباقات المخصصة", "Not for custom plans")}</Chip>}
                      {c.batchId && (
                        <button type="button" onClick={() => resetPage(setBatchId)(c.batchId)}>
                          <Chip tone="amber">
                            <Ticket size={11} className="me-1" /> {t("دفعة", "Batch")} #{c.batchId}
                          </Chip>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Dropdown
                      align="end"
                      trigger={
                        <button type="button" aria-label={t("خيارات", "Options")} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:text-zinc-200 dark:hover:bg-zinc-800">
                          <MoreHorizontal size={18} />
                        </button>
                      }
                      items={[
                        { label: t("تعديل", "Edit"), Icon: Pencil, onSelect: () => setDialog({ kind: "coupon", coupon: c }) },
                        {
                          label: t("من استخدمه", "Who used it"),
                          Icon: BarChart3,
                          onSelect: () => setDialog({ kind: "usage", usage: "coupon", id: c.id, title: t(`استخدام ${c.code}`, `${c.code} usage`) }),
                        },
                        {
                          label: c.isActive ? t("إيقاف", "Turn off") : t("تفعيل", "Turn on"),
                          Icon: Power,
                          danger: c.isActive,
                          separatorBefore: true,
                          onSelect: () => toggle(c),
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
            {!isLoading && data?.items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-zinc-500">
                  {t("لا توجد كوبونات بهذه التصفية.", "No coupons match this filter.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} className={ghostButton}>
            <ChevronRight size={16} /> {t("الأحدث", "Newer")}
          </button>
          <span className="tabular-nums text-zinc-500">
            {page} / {pageCount} · {t(`${data?.total} كوبون`, `${data?.total} coupons`)}
          </span>
          <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= pageCount} className={ghostButton}>
            {t("الأقدم", "Older")} <ChevronLeft size={16} />
          </button>
        </div>
      )}

      {dialog?.kind === "coupon" && <CouponDialog coupon={dialog.coupon} onClose={() => setDialog(null)} />}
      {dialog?.kind === "batch" && <BatchDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "usage" && (
        <UsageDialog kind={dialog.usage} id={dialog.id} title={dialog.title} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
