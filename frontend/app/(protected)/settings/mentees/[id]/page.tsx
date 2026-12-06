"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BarChart3, BellRing, ChevronRight, Lock, RotateCcw, ShieldOff, UserMinus } from "lucide-react";
import { getCodedApiError } from "@/app/lib/api-error";
import {
  useApproveMenteeChange,
  useMentee,
  useRejectMenteeChange,
  useUnlinkMentee,
} from "@/app/hooks/useMentorship";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { awaitsApproval, toastMentorshipError } from "@/app/lib/mentorship";
import { PRIVILEGE_LABEL } from "@/app/constants/mentorship.constants";
import UserAvatar from "@/components/ui/UserAvatar";
import { ConfirmDialog } from "@/components/ExecutionBoard/ConfirmDialog";
import { PrivilegeChips, UnlockCodePanel } from "@/components/Settings/Mentees/MenteeBits";
import { WeekChart } from "@/components/Settings/Mentees/WeekChart";
import { MenteeBlocker } from "@/components/Settings/Mentees/MenteeBlocker";
import { SignUpToUse } from "@/components/Settings/Mentors/SignUpToUse";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

const BackLink = () => (
  <Link
    href="/settings/mentees"
    className="flex w-fit items-center gap-1 text-sm font-semibold text-zinc-500 transition hover:text-blue-600 dark:hover:text-blue-300 dark:text-zinc-400"
  >
    <ChevronRight size={16} />
    {tx("متعلميّ", "My learners")}
  </Link>
);

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof BarChart3;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100">
        <Icon size={18} className="text-blue-600 dark:text-blue-400" />
        {title}
      </h2>
      {children}
    </section>
  );
}

const NotShared = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
    {children}
  </p>
);

const MenteeDetailPage = () => {
  const { t } = useI18n();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const authKind = useAuthKind();

  const { data: mentee, isLoading, isError, error, refetch } = useMentee(id);
  const approve = useApproveMenteeChange();
  const reject = useRejectMenteeChange();
  const unlink = useUnlinkMentee();
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  if (authKind === "guest") {
    return <SignUpToUse title={tx("متعلميّ", "My learners")} message={t("أنشئ حسابًا مجانيًا لتتابع المتعلمين الذين يدعونك.", "Create a free account to follow the learners who invite you.")} />;
  }

  if (authKind === "none" || isLoading) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("جاري التحميل...", "Loading...")}</p>;
  }

  if (isError || !mentee) {
    const code = getCodedApiError(error)?.code;
    const gone = code === "mentorship_not_found";
    // The mentor's plan doesn't cover this student now: no data, but
    // unlinking still works.
    if (code === "mentorship_paused") {
      return (
        <div className="flex flex-col gap-4">
          <BackLink />
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-amber-200 bg-white p-6 dark:border-amber-900/50 dark:bg-zinc-900">
            <p className="font-bold text-zinc-900 dark:text-zinc-100">{t("المتابعة متوقفة لانتهاء باقتك", "Following is paused because your plan ended")}</p>
            <p className="text-sm text-zinc-500">{t("جددها لتتابع هذا المتعلم مرة أخرى. لم يُحذف شيء من بياناته.", "Renew it to follow this learner again. None of their data was deleted.")}</p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/subscription?audience=Mentor"
                className="rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-800"
              >
                {t("اعرض العروض", "See the offers")}
              </Link>
              <button
                type="button"
                onClick={() =>
                  void unlink
                    .mutateAsync(id)
                    .then(() => {
                      toastSuccess("انتهت المتابعة", "Following ended");
                      router.replace("/settings/mentees");
                    })
                    .catch((err) => toastMentorshipError(t("تعذر إنهاء المتابعة", "Couldn't end following"), err))
                }
                disabled={unlink.isPending}
                className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/30"
              >
                <UserMinus size={15} /> {t("إلغاء المتابعة", "Stop following")}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-red-600 dark:text-red-400">
            {gone ? t("هذا المتعلم لم يعد مرتبطًا بك.", "This learner is no longer linked to you.") : t("تعذر تحميل بيانات المتعلم", "Couldn't load the learner's data")}
          </p>
          {!gone && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="flex items-center gap-1.5 rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-800"
            >
              <RotateCcw size={14} />
              {t("إعادة المحاولة", "Try again")}
            </button>
          )}
        </div>
      </div>
    );
  }

  const busy = approve.isPending || reject.isPending || unlink.isPending;

  const handleApprove = async () => {
    try {
      const result = await approve.mutateAsync(mentee.id);
      if (result === null) {
        toastSuccess(`انتهت متابعتك لـ ${mentee.studentName}`, `You stopped following ${mentee.studentName}`);
        router.replace("/settings/mentees");
      } else {
        toastSuccess("تمت الموافقة على الطلب", "Request approved");
      }
    } catch (err) {
      toastMentorshipError(t("تعذرت الموافقة", "Couldn't approve"), err);
    }
  };

  const handleReject = async () => {
    try {
      await reject.mutateAsync(mentee.id);
      toastSuccess("تم رفض الطلب، وبقيت الصلاحيات كما هي", "Request declined; the permissions stay as they are");
    } catch (err) {
      toastMentorshipError(t("تعذر رفض الطلب", "Couldn't decline the request"), err);
    }
  };

  const handleUnlink = async () => {
    setConfirmUnlink(false);
    try {
      await unlink.mutateAsync(mentee.id);
      toastSuccess(`انتهت متابعتك لـ ${mentee.studentName}`, `You stopped following ${mentee.studentName}`);
      router.replace("/settings/mentees");
    } catch (err) {
      toastMentorshipError(t("تعذر إنهاء المتابعة", "Couldn't end following"), err);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {confirmUnlink && (
        <ConfirmDialog
          title={t(`إنهاء متابعة ${mentee.studentName}؟`, `Stop following ${mentee.studentName}?`)}
          description={t("تنتهي كل صلاحياتك فورًا، ومنها قفل الحجب إن كان معك.", "All your permissions end right away, including the blocker lock if you hold it.")}
          confirmLabel={t("إنهاء المتابعة", "Stop following")}
          onConfirm={() => void handleUnlink()}
          onClose={() => setConfirmUnlink(false)}
        />
      )}

      <BackLink />

      {/* Header */}
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar name={mentee.studentName} photoUrl={mentee.studentPhotoUrl} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{mentee.studentName}</h1>
          <div className="mt-1">
            <PrivilegeChips privileges={mentee} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setConfirmUnlink(true)}
          disabled={busy}
          className="flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          <UserMinus size={15} />
          {t("إنهاء المتابعة", "Stop following")}
        </button>
      </div>

      {/* A change waiting for this mentor */}
      {awaitsApproval(mentee) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-100">
          <p className="flex items-center gap-2 font-bold">
            <BellRing size={18} />
            {mentee.endRequested
              ? t(`طلب من ${mentee.studentName}: إنهاء المتابعة`, `Request from ${mentee.studentName}: stop following`)
              : t(
                  `طلب من ${mentee.studentName}: إيقاف ${mentee.removalRequested
                    .map((name) => `«${PRIVILEGE_LABEL[name] ?? name}»`)
                    .join(" و")}`, // i18n-ok
                  `Request from ${mentee.studentName}: turn off ${mentee.removalRequested
                    .map((name) => `"${PRIVILEGE_LABEL[name] ?? name}"`)
                    .join(" and ")}`,
                )}
          </p>
          <p className="text-sm opacity-90">
            {mentee.endRequested
              ? t("بالموافقة تنتهي المتابعة وكل صلاحياتها. بالرفض تبقى كما هي.", "Approving ends the following and all its permissions. Declining keeps them.")
              : t("بالموافقة تتوقف هذه الصلاحية. بالرفض تبقى كما هي.", "Approving turns this permission off. Declining keeps it.")}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleApprove()}
              disabled={busy}
              className="rounded-full bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:opacity-50"
            >
              {approve.isPending ? t("جاري...", "Working...") : t("موافقة", "Approve")}
            </button>
            <button
              type="button"
              onClick={() => void handleReject()}
              disabled={busy}
              className="rounded-full border border-blue-300 px-5 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-100 disabled:opacity-50 dark:border-blue-800 dark:text-blue-200 dark:hover:bg-blue-900/40"
            >
              {reject.isPending ? t("جاري...", "Working...") : t("رفض", "Decline")}
            </button>
          </div>
        </div>
      )}

      {/* The unlock code, for the lock holder */}
      {mentee.unlockCode ? (
        <UnlockCodePanel
          code={mentee.unlockCode}
          expiresAt={mentee.unlockCodeExpiresAt}
          studentName={mentee.studentName}
        />
      ) : (
        mentee.canLockBlocker && (
          <p className="flex items-start gap-2 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-200">
            <Lock size={16} className="mt-0.5 shrink-0" />
            {t(
              `معك قفل حجب ${mentee.studentName}. حين يُطلب رمز فتح يظهر هنا، فتشاركه ليُدخَل في التطبيق.`,
              `You hold ${mentee.studentName}'s blocker lock. When an unlock code is requested it shows here, so you can share it to be entered in the app.`,
            )}
          </p>
        )
      )}

      <Section icon={BarChart3} title={t("الأداء في آخر 7 أيام", "Performance in the last 7 days")}>
        {mentee.week ? (
          <WeekChart week={mentee.week} />
        ) : (
          <NotShared>{t("لم تُشارَك بيانات الأداء معك.", "Performance data isn't shared with you.")}</NotShared>
        )}
      </Section>

      <Section icon={ShieldOff} title={t("منع المشتتات", "Distraction blocker")}>
        {mentee.blocker ? (
          <MenteeBlocker blocker={mentee.blocker} />
        ) : (
          <NotShared>{t("لم تُشارَك إعدادات الحجب معك.", "Blocking settings aren't shared with you.")}</NotShared>
        )}
      </Section>
    </div>
  );
};

export default MenteeDetailPage;
