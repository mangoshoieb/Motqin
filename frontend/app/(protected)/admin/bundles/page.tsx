"use client";

import { useState } from "react";
import { FileCog, Link2, MoreHorizontal, Pencil, Plus, SlidersHorizontal, Ban } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import Skeleton from "@/components/ui/Skeleton";
import { AUDIENCE_LABELS } from "@/app/constants/payment.constants";
import { bundleName, durationLabel, formatEgp } from "@/app/lib/payments";
import { useAdminBundles, useAdminPartners, useDeactivateBundle } from "@/app/hooks/useAdminPayments";
import { Bundle, BundleAudience } from "@/app/types/payment.types";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AdminHeader, Chip } from "@/components/Admin/AdminHeader";
import { BundleFeaturesDialog, BundleInfoDialog, CatalogueDialog } from "@/components/Admin/BundleDialogs";
import { Dropdown, Segmented, primaryButton, secondaryButton } from "@/components/TrackingTables/ui";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

type AudienceFilter = "all" | BundleAudience | "system";
type ActiveFilter = "active" | "retired" | "all";

type DialogState =
  | { kind: "info"; bundle?: Bundle }
  | { kind: "features"; bundle: Bundle }
  | { kind: "retire"; bundle: Bundle }
  | { kind: "catalogue" }
  | null;

export default function AdminBundlesPage() {
  const { t } = useI18n();
  const { data: bundles, isLoading } = useAdminBundles();
  const { data: partners = [] } = useAdminPartners();
  const deactivate = useDeactivateBundle();
  const [audience, setAudience] = useState<AudienceFilter>("all");
  const [active, setActive] = useState<ActiveFilter>("active");
  const [dialog, setDialog] = useState<DialogState>(null);

  const free = bundles?.find((b) => b.kind === "Free");
  const shown = (bundles ?? []).filter((b) => {
    if (audience === "system" ? b.kind === "Paid" : audience !== "all" && b.audience !== audience) return false;
    if (active === "active" && !b.isActive) return false;
    if (active === "retired" && b.isActive) return false;
    return true;
  });

  // Partner offers are hidden from the list and opened by this link.
  const copyLink = async (bundle: Bundle) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/subscription/checkout?bundleId=${bundle.id}`);
      toastSuccess("تم نسخ رابط الباقة", "Plan link copied");
    } catch {
      toast.error(t("تعذر النسخ", "Couldn't copy"));
    }
  };

  return (
    <div>
      <AdminHeader
        title={t("الباقات", "Plans")}
        subtitle={t("تعديل باقة مدفوعة يصل للمشترين الجدد فقط. باقات الملف (لها كود) تُعدّل من ملف الباقات.", "Editing a paid plan reaches new buyers only. File plans (with a code) are edited from the plans file.")}
        actions={
          <>
            <button type="button" onClick={() => setDialog({ kind: "catalogue" })} className={secondaryButton}>
              <FileCog size={17} /> {t("ملف الباقات", "Plans file")}
            </button>
            <button type="button" onClick={() => setDialog({ kind: "info" })} disabled={!free} className={primaryButton}>
              <Plus size={17} /> {t("باقة جديدة", "New plan")}
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <Segmented<AudienceFilter>
          value={audience}
          onChange={setAudience}
          options={[
            { value: "all", label: t("الكل", "All") },
            { value: "Student", label: t("متعلمون", "Learners") },
            { value: "Teacher", label: t("مدرسون", "Teachers") },
            { value: "Mentor", label: t("أولياء أمور", "Parents") },
            { value: "system", label: t("النظام", "System") },
          ]}
        />
        <Segmented<ActiveFilter>
          value={active}
          onChange={setActive}
          options={[
            { value: "active", label: t("المتاحة", "Available") },
            { value: "retired", label: t("الموقوفة", "Stopped") },
            { value: "all", label: t("الكل", "All") },
          ]}
        />
      </div>

      <div className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-xs text-zinc-500 dark:border-zinc-800">
              <th className="px-5 py-3 text-start font-semibold">{t("الباقة", "Plan")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("الكود", "Code")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("لمن", "For")}</th>
              <th className="px-3 py-3 text-end font-semibold">{t("السعر", "Price")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("المدة", "Duration")}</th>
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
            {shown.map((bundle) => {
              const partner = partners.find((p) => p.id === bundle.partnerId);
              return (
                <tr key={bundle.id} className={cn(!bundle.isActive && "opacity-60")}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{bundleName(bundle)}</p>
                    <p className="text-xs text-zinc-500" dir="auto">
                      {t(bundle.title, bundle.titleEn?.trim() || bundle.title)} · #{bundle.id}
                      {partner && ` · ${partner.name}`}
                    </p>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs" dir="ltr">
                    {bundle.code ?? "—"}
                  </td>
                  <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">
                    {bundle.audience ? AUDIENCE_LABELS[bundle.audience] : bundle.kind === "Paid" ? "—" : t("الكل", "All")}
                  </td>
                  <td className="px-3 py-3 text-end tabular-nums">{bundle.kind === "Paid" ? formatEgp(bundle.price) : t("مجانًا", "Free")}</td>
                  <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{bundle.kind === "Paid" ? durationLabel(bundle) : bundle.quotaPeriod === "Lifetime" ? t("مدى التجربة", "Trial lifetime") : t("شهريًا", "Monthly")}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {bundle.kind !== "Paid" && <Chip tone="blue">{t("نظام", "System")}</Chip>}
                      {bundle.isActive ? <Chip tone="green">{t("متاحة", "Available")}</Chip> : <Chip>{t("موقوفة", "Stopped")}</Chip>}
                      {bundle.isHidden && bundle.kind === "Paid" && <Chip tone="amber">{t("مخفية", "Hidden")}</Chip>}
                      {bundle.customizable && <Chip tone="blue">{t("على كيفك", "Custom")}</Chip>}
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
                        { label: t("تعديل البيانات", "Edit details"), Icon: Pencil, onSelect: () => setDialog({ kind: "info", bundle }) },
                        { label: t("تعديل الحدود", "Edit limits"), Icon: SlidersHorizontal, onSelect: () => setDialog({ kind: "features", bundle }) },
                        ...(bundle.kind === "Paid"
                          ? [
                              { label: t("نسخ رابط الباقة", "Copy plan link"), Icon: Link2, onSelect: () => void copyLink(bundle) },
                              {
                                label: t("إيقاف البيع", "Stop selling"),
                                Icon: Ban,
                                danger: true,
                                separatorBefore: true,
                                disabled: !bundle.isActive,
                                onSelect: () => setDialog({ kind: "retire", bundle }),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
            {!isLoading && shown.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-zinc-500">
                  {t("لا توجد باقات بهذه التصفية.", "No plans match this filter.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dialog?.kind === "info" && <BundleInfoDialog bundle={dialog.bundle} freeBundle={free} onClose={() => setDialog(null)} />}
      {dialog?.kind === "features" && <BundleFeaturesDialog bundle={dialog.bundle} onClose={() => setDialog(null)} />}
      {dialog?.kind === "catalogue" && <CatalogueDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === "retire" && (
        <ConfirmDialog
          title={t(`إيقاف بيع ${bundleName(dialog.bundle)}؟`, `Stop selling ${bundleName(dialog.bundle)}?`)}
          message={t("لن يستطيع أحد شراءها بعد الآن، والمشتركون الحاليون يحتفظون بها حتى تنتهي.", "No one can buy it anymore, and current subscribers keep it until it ends.")}
          confirmLabel={t("إيقاف البيع", "Stop selling")}
          cancelLabel={t("إلغاء", "Cancel")}
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            deactivate.mutate(dialog.bundle.id, { onSuccess: () => toastSuccess("تم إيقاف بيع الباقة", "Plan no longer on sale") });
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
