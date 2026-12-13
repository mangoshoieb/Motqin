"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileSpreadsheet,
  Infinity as InfinityIcon,
  Plus,
  Send,
  Sparkles,
  Table2,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useAuth } from "@/app/(public)/context/auth.context";
import { shortName } from "@/app/lib/user";
import { useMySubscription } from "@/app/hooks/usePayments";
import { useAssistants, useReports, useTrackingTables } from "@/app/hooks/useTrackingTables";
import { isOwnTable } from "@/app/lib/tracking-table";
import { featureLabel, formatDay, formatMoney, toUtcDate } from "@/app/lib/payments";
import { momentMs } from "@/app/lib/date";
import { AUDIENCE_GROUPS } from "@/app/constants/payment.constants";
import { MySubscription, Quota } from "@/app/types/payment.types";
import { ReportBatch, TrackingTableSummary } from "@/app/types/tracking-table.types";
import { BundleName } from "@/components/Payments/BillingBits";
import { TableCard } from "@/components/TrackingTables/TableCard";
import Skeleton from "@/components/ui/Skeleton";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

// A plan ending within this many days, or a limit used this much, goes on
// the attention list.
const ENDING_DAYS = 7;
const NEAR_LIMIT = 0.8;
const WEEK_MS = 7 * 86_400_000;
const RECENT_TABLES = 4;

const card =
  "rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6";

const daysUntil = (iso: string | null | undefined) => {
  const end = toUtcDate(iso);
  return end ? Math.ceil((end.getTime() - Date.now()) / 86_400_000) : null;
};

const isThisWeek = (iso: string | undefined) =>
  !!iso && Date.now() - (momentMs(iso) ?? 0) <= WEEK_MS;

// The plan limits that belong to a teacher: tracking tables and following
// students (the student-side "Mentors" limit isn't theirs).
const teacherQuotas = (quotas: Quota[]) =>
  quotas.filter(
    (q) =>
      AUDIENCE_GROUPS.Teacher.includes(q.group) &&
      q.feature !== "Mentors" &&
      q.type !== "Access" &&
      q.access !== "Off",
  );

const usedRatio = (q: Quota) =>
  q.access === "Unlimited" || q.remaining === null || !q.limit ? 0 : Math.min(1, q.used / q.limit);

// ---- Hero ---------------------------------------------------------------------

function StatTile({
  icon: Icon,
  label,
  value,
  tone,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string | null;
  tone: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white/80 p-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900/80"
    >
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl", tone)}>
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
          {value ?? <Skeleton className="my-0.5 h-7 w-10" />}
        </div>
        <p className="truncate text-xs font-semibold text-zinc-500 dark:text-zinc-400">{label}</p>
      </div>
    </Link>
  );
}

function Hero({
  name,
  tables,
  reports,
  reportsFailed,
  assistantsCount,
}: {
  name: string;
  tables: TrackingTableSummary[] | undefined;
  reports: ReportBatch[] | undefined;
  reportsFailed: boolean;
  assistantsCount: number | null | "error";
}) {
  const { t } = useI18n();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("صباح الخير", "Good morning") : t("مساء الخير", "Good evening");
  const own = tables?.filter((t) => isOwnTable(t) && !t.isDeleted);
  const students = own?.reduce((sum, t) => sum + t.rows, 0);
  const sentThisWeek = reports
    ?.filter((r) => isThisWeek(r.createdAt))
    .reduce((sum, r) => sum + (r.counts.sent ?? 0), 0);

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-100 sm:text-4xl">
          {greeting}{t("، ", ", ")}<span className="text-blue-700 dark:text-blue-400">{t("أ.", "Mr./Ms.")} {name}</span>
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400 sm:text-base">
          {t("إليك ملخص مجموعاتك ومتعلميك اليوم.", "Here's a summary of your groups and learners today.")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          icon={Table2}
          label={t("جداول المتابعة", "Tracking tables")}
          value={own ? own.length : null}
          tone="bg-blue-600/10 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
          href="/tracking-tables"
        />
        <StatTile
          icon={Users}
          label={t("المتعلمون في كل الجداول", "Learners across all tables")}
          value={students ?? null}
          tone="bg-emerald-600/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
          href="/tracking-tables"
        />
        <StatTile
          icon={Send}
          label={t("رسائل أُرسلت هذا الأسبوع", "Messages sent this week")}
          value={sentThisWeek ?? (reportsFailed ? "—" : null)}
          tone="bg-violet-600/10 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300"
          href="/tracking-tables?tab=reports"
        />
        <StatTile
          icon={UsersRound}
          label={t("المساعدون", "Assistants")}
          value={assistantsCount === "error" ? "—" : assistantsCount}
          tone="bg-amber-500/10 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
          href="/settings/assistants"
        />
      </div>
    </section>
  );
}

// ---- Recent tables ------------------------------------------------------------

function RecentTables({ tables, isLoading }: { tables: TrackingTableSummary[] | undefined; isLoading: boolean }) {
  const { t } = useI18n();
  const own = (tables ?? [])
    .filter((t) => isOwnTable(t) && !t.isDeleted)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("آخر جداولك", "Your latest tables")}</h2>
        {own.length > RECENT_TABLES && (
          <Link href="/tracking-tables" className="flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-400">
            {t("كل الجداول", "All tables")} ({own.length}) <ArrowLeft size={14} />
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-40 rounded-3xl" />
          ))}
        </div>
      ) : own.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-zinc-300 bg-white px-6 py-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <span className="flex size-14 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/25 dark:from-blue-700 dark:to-indigo-800">
            <Table2 size={26} />
          </span>
          <p className="mt-4 font-bold text-zinc-900 dark:text-zinc-100">{t("ابدأ أول جدول متابعة", "Start your first tracking table")}</p>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">{t("أنشئ جدولًا لكل مجموعة، أو استورد كشف المتعلمين من Excel.", "Create a table for each group, or import the learner list from Excel.")}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/tracking-tables?dialog=import"
              className="flex items-center gap-2 rounded-xl border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet size={16} /> {t("استيراد من Excel", "Import from Excel")}
            </Link>
            <Link
              href="/tracking-tables?dialog=create"
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
            >
              <Plus size={16} /> {t("جدول جديد", "New table")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {own.slice(0, RECENT_TABLES).map((table) => (
            <TableCard key={table.groupId} table={table} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---- Bundle usage -------------------------------------------------------------

function QuotaBar({ quota: q }: { quota: Quota }) {
  const { t } = useI18n();
  const unlimited = q.access === "Unlimited" || q.remaining === null;
  const ratio = usedRatio(q);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 truncate font-semibold text-zinc-700 dark:text-zinc-300">
          {featureLabel(q.feature, q.displayName)}
        </span>
        {unlimited ? (
          <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <InfinityIcon size={14} /> {t("غير محدود", "Unlimited")}
          </span>
        ) : (
          <span className="shrink-0 text-xs text-zinc-500">
            {t("متبقي", "Left:")} <b className="tabular-nums text-zinc-900 dark:text-zinc-100">{formatMoney(q.remaining ?? 0)}</b> {t("من", "of")}{" "}
            <span className="tabular-nums">{formatMoney(q.limit ?? 0)}</span>
          </span>
        )}
      </div>
      {!unlimited && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700",
              ratio >= 1
                ? "bg-rose-500 dark:bg-rose-700"
                : ratio >= NEAR_LIMIT
                  ? "bg-amber-500 dark:bg-amber-700"
                  : "bg-blue-600 dark:bg-blue-700",
            )}
            style={{ width: `${ratio * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

// The plan and what's left of each teacher limit.
function BundleCard({ me, isLoading }: { me: MySubscription | undefined; isLoading: boolean }) {
  const { t } = useI18n();
  // Taken once: how far through the plan period we are doesn't need to
  // tick while the page is open.
  const [now] = useState(() => Date.now());

  if (isLoading || !me) {
    return (
      <section className={card}>
        <Skeleton className="h-6 w-32" />
        <Skeleton className="mt-4 h-3 w-full" />
        <div className="mt-6 flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </section>
    );
  }

  const { current } = me;
  const paid = current.kind === "Paid";
  const left = paid ? daysUntil(current.endDate) : null;
  const start = toUtcDate(current.startDate)?.getTime();
  const end = toUtcDate(current.endDate)?.getTime();
  const periodRatio =
    paid && start && end && end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : null;
  // Most used first, so what's running out is on top.
  const quotas = teacherQuotas(me.quotas).sort((a, b) => usedRatio(b) - usedRatio(a));
  const renewHref = `/subscription/checkout?bundleId=${current.bundleId}${current.groups?.length ? `&groups=${current.groups.join(",")}` : ""}`;

  return (
    <section className={card}>
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-600/25 dark:from-blue-700 dark:to-indigo-800">
          <Sparkles size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-zinc-500">{t("باقتك الحالية", "Your current plan")}</p>
          <h2 className="truncate text-lg font-bold text-zinc-900 dark:text-zinc-100">
            <BundleName bundleId={current.bundleId} kind={current.kind} title={current.bundleTitle} titleEn={current.bundleTitleEn} />
          </h2>
        </div>
      </div>

      {paid ? (
        <div className="mt-4">
          <div className="flex items-baseline justify-between text-xs text-zinc-500">
            <span>
              {current.inGrace
                ? t(`انتهت · متاحة حتى ${formatDay(current.graceEndsAt)}`, `Ended · available until ${formatDay(current.graceEndsAt)}`)
                : left !== null
                  ? left <= 0
                    ? t("تنتهي اليوم", "Ends today")
                    : t(`يتبقى ${left} ${left <= 10 ? "أيام" : "يومًا"}`, `${left} days left`)
                  : null}
            </span>
            <span>{t(`تنتهي ${formatDay(current.endDate)}`, `Ends ${formatDay(current.endDate)}`)}</span>
          </div>
          {periodRatio !== null && (
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className={cn(
                  "h-full rounded-full",
                  current.inGrace || (left !== null && left <= ENDING_DAYS)
                    ? "bg-amber-500 dark:bg-amber-700"
                    : "bg-gradient-to-l from-blue-500 to-indigo-600 dark:from-blue-700 dark:to-indigo-800",
                )}
                style={{ width: `${periodRatio * 100}%` }}
              />
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-zinc-500">{t("الباقة المجانية متاحة دائمًا وتتجدد حدودها كل شهر.", "The free plan is always available and its limits renew every month.")}</p>
      )}

      {quotas.length > 0 && (
        <div className="mt-5 flex flex-col gap-3.5 border-t border-zinc-100 pt-5 dark:border-zinc-800">
          {quotas.map((q) => (
            <QuotaBar key={q.feature} quota={q} />
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {paid && me.current.inGrace && (
          <Link
            href={renewHref}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
          >
            {t("تجديد", "Renew")}
          </Link>
        )}
        <Link
          href="/subscription"
          className={cn(
            "flex-1 rounded-xl px-4 py-2 text-center text-sm font-bold transition",
            paid
              ? "border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              : "bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800",
          )}
        >
          {paid ? t("تغيير الباقة", "Change the plan") : t("ترقية الباقة", "Upgrade the plan")}
        </Link>
      </div>
      <Link
        href="/settings/billing/limits"
        className="mt-3 flex items-center justify-center gap-1 text-xs font-semibold text-zinc-500 hover:text-blue-700 dark:hover:text-blue-400"
      >
        {t("كل حدود باقتي", "All my plan limits")} <ArrowLeft size={12} />
      </Link>
    </section>
  );
}

// ---- Quick actions ------------------------------------------------------------

const QUICK_ACTIONS: { label: string; href: string; icon: LucideIcon; tone: string }[] = [
  {
    get label() { return tx("جدول جديد", "New table"); },
    href: "/tracking-tables?dialog=create",
    icon: Plus,
    tone: "bg-blue-600/10 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300",
  },
  {
    get label() { return tx("استيراد من Excel", "Import from Excel"); },
    href: "/tracking-tables?dialog=import",
    icon: FileSpreadsheet,
    tone: "bg-emerald-600/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300",
  },
  {
    get label() { return tx("التقارير المرسلة", "Sent reports"); },
    href: "/tracking-tables?tab=reports",
    icon: Send,
    tone: "bg-violet-600/10 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300",
  },
  {
    get label() { return tx("المساعدون", "Assistants"); },
    href: "/settings/assistants",
    icon: UsersRound,
    tone: "bg-amber-500/10 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300",
  },
];

function QuickActions() {
  const { t } = useI18n();
  return (
    <section className={card}>
      <h2 className="mb-4 text-lg font-bold text-zinc-900 dark:text-zinc-100">{t("إجراءات سريعة", "Quick actions")}</h2>
      <div className="grid grid-cols-2 gap-2">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-100 p-3 text-center text-xs font-semibold text-zinc-700 transition hover:-translate-y-0.5 hover:border-zinc-200 hover:shadow-sm dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-700"
            >
              <span className={cn("flex size-10 items-center justify-center rounded-xl", action.tone)}>
                <Icon size={18} />
              </span>
              {action.label}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ---- Page ---------------------------------------------------------------------

// The home page for teacher accounts: their groups and students, what needs
// their attention, and what's left of their plan.
export default function TeacherHome() {
  const { user } = useAuth();
  const { data: tables, isLoading: tablesLoading } = useTrackingTables();
  const { data: reports, isError: reportsFailed } = useReports();
  const assistants = useAssistants();
  const { data: me, isLoading: planLoading } = useMySubscription();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <Hero
        // Some teachers already put "أ." in their name; don't say it twice.
        name={shortName(user?.fullName?.replace(/^\s*أ\s*\.\s*/, ""))} // i18n-ok
        tables={tables}
        reports={reports}
        reportsFailed={reportsFailed}
        assistantsCount={assistants.isError ? "error" : assistants.data ? assistants.data.length : null}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <RecentTables tables={tables} isLoading={tablesLoading} />
        </div>
        <div className="flex flex-col gap-6">
          <BundleCard me={me} isLoading={planLoading} />
          <QuickActions />
        </div>
      </div>
    </div>
  );
}
