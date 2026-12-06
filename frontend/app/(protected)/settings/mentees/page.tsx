"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, Check, ChevronLeft, GraduationCap, Inbox, PauseCircle, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import {
  useAcceptMentorRequest,
  useDeclineMentorRequest,
  useIncomingMentorRequests,
  useMentees,
} from "@/app/hooks/useMentorship";
import {
  awaitsApproval,
  formatPlans,
  formatSessions,
  toastMentorshipError,
} from "@/app/lib/mentorship";
import { formatUsage } from "@/app/constants/focus.constants";
import UserAvatar from "@/components/ui/UserAvatar";
import { PrivilegeChips, UnlockCodePanel } from "@/components/Settings/Mentees/MenteeBits";
import { SignUpToUse } from "@/components/Settings/Mentors/SignUpToUse";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const MenteesSettingsPage = () => {
  const { t, isEn } = useI18n();
  const authKind = useAuthKind();
  const incoming = useIncomingMentorRequests();
  const mentees = useMentees();
  const accept = useAcceptMentorRequest();
  const decline = useDeclineMentorRequest();
  const [busyId, setBusyId] = useState<number | null>(null);

  if (authKind === "guest") {
    return (
      <SignUpToUse
        title={t("متعلميّ", "My learners")}
        message={t("أنشئ حسابًا مجانيًا ليدعوك المتعلمون كمشرف برقم هاتفك، وتتابع ما يشاركونه معك.", "Create a free account so learners can invite you as a mentor by your phone number, and follow what they share with you.")}
      />
    );
  }

  if (authKind === "none" || incoming.isLoading || mentees.isLoading) {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("جاري التحميل...", "Loading...")}</p>;
  }

  if (mentees.isError || !mentees.data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-red-600 dark:text-red-400">{t("تعذر تحميل متعلميك", "Couldn't load your learners")}</p>
        <button
          type="button"
          onClick={() => void mentees.refetch()}
          className="flex items-center gap-1.5 rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-800"
        >
          <RotateCcw size={14} />
          {t("إعادة المحاولة", "Try again")}
        </button>
      </div>
    );
  }

  const requests = incoming.data ?? [];
  // Paused students (the plan doesn't cover them now) go last.
  const sortedMentees = [...mentees.data].sort((a, b) => Number(!!a.paused) - Number(!!b.paused));
  const pausedCount = mentees.data.filter((m) => m.paused).length;

  const answer = async (id: number, studentName: string, accepted: boolean) => {
    setBusyId(id);
    try {
      if (accepted) {
        await accept.mutateAsync(id);
        toastSuccess(`أصبحت مشرفًا لـ ${studentName}`, `You're now ${studentName}'s mentor`);
      } else {
        await decline.mutateAsync(id);
        toastSuccess("تم رفض الطلب", "Request declined");
      }
    } catch (error) {
      toastMentorshipError(accepted ? t("تعذر قبول الطلب", "Couldn't accept the request") : t("تعذر رفض الطلب", "Couldn't decline the request"), error);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{t("متعلميّ", "My learners")}</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {t("المتعلمون الذين اختاروك مشرفًا. ترى فقط ما يشاركونه معك.", "Learners who chose you as their mentor. You see only what they share with you.")}
        </p>
      </div>

      {/* Requests waiting for an answer */}
      {requests.length > 0 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-blue-200 bg-white p-6 dark:border-blue-900/60 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
              <Inbox size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("طلبات إشراف جديدة", "New mentoring requests")}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                {t("بعد القبول لا ترى شيئًا حتى يختار المتعلم ما يشاركه معك.", "After accepting, you see nothing until the learner chooses what to share with you.")}
              </p>
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {requests.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 dark:border-zinc-800"
              >
                <UserAvatar name={request.studentName} photoUrl={request.studentPhotoUrl} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">{request.studentName}</p>
                  <p dir="ltr" className="text-start text-xs text-zinc-500 dark:text-zinc-400">
                    {request.studentPhone}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void answer(request.id, request.studentName, false)}
                    disabled={busyId !== null}
                    className="flex items-center gap-1 rounded-full border border-zinc-200 px-4 py-2 text-sm text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <X size={15} />
                    {t("رفض", "Decline")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void answer(request.id, request.studentName, true)}
                    disabled={busyId !== null}
                    className="flex items-center gap-1 rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Check size={15} />
                    {busyId === request.id ? t("جاري...", "Working...") : t("قبول", "Accept")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Students */}
      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
            <GraduationCap size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("المتعلمون الذين تتابعهم", "Learners you follow")}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {t("تتحدّث القائمة تلقائيًا، فيظهر رمز فتح الحجب فور طلبه.", "The list updates on its own, so an unlock code shows as soon as it's asked for.")}
            </p>
          </div>
        </div>

        {mentees.data.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            {t("لا يتابعك أي متعلم بعد. حين يدعوك متعلم برقم هاتفك تظهر دعوته هنا.", "No learner follows you yet. When a learner invites you by phone number, the invitation shows here.")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {pausedCount > 0 && (
              <li className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <PauseCircle size={18} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  {isEn
                    ? `Your current plan doesn't cover ${pausedCount === 1 ? "1 learner" : `${pausedCount} learners`}, so following them is paused. Nothing was deleted, and it comes back when you renew or upgrade your plan. The earliest accepted are followed first.`
                    : `باقتك الحالية لا تغطي ${ // i18n-ok
                        pausedCount === 1
                          ? "متعلمًا واحدًا" // i18n-ok
                          : pausedCount === 2
                            ? "متعلمَين" // i18n-ok
                            : pausedCount <= 10
                              ? `${pausedCount} متعلمين` // i18n-ok
                              : `${pausedCount} متعلمًا` // i18n-ok
                      }، فتوقفت متابعتهم. لم يُحذف شيء، وتعود متابعتهم عند تجديد باقتك أو ترقيتها. الأقدم قبولًا يُتابَع أولًا.` /* i18n-ok */}
                </span>
                <Link href="/subscription?audience=Mentor" className="rounded-full bg-amber-500 dark:bg-amber-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-600 dark:hover:bg-amber-700">
                  {t("اعرض العروض", "See the offers")}
                </Link>
              </li>
            )}
            {sortedMentees.map((mentee) =>
              mentee.paused ? (
                <li
                  key={mentee.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-900/60"
                >
                  <span className="opacity-50 grayscale">
                    <UserAvatar name={mentee.studentName} photoUrl={mentee.studentPhotoUrl} size={44} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-zinc-500">{mentee.studentName}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">{t("جدد باقتك لتتابع هذا المتعلم مرة أخرى", "Renew your plan to follow this learner again")}</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-zinc-200 px-2.5 py-0.5 text-[11px] font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    <PauseCircle size={12} /> {t("متوقفة", "Paused")}
                  </span>
                </li>
              ) : (
              <li key={mentee.id} className="flex flex-col gap-3">
                <Link
                  href={`/settings/mentees/${mentee.id}`}
                  className="group flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-zinc-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/20"
                >
                  <UserAvatar name={mentee.studentName} photoUrl={mentee.studentPhotoUrl} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100">{mentee.studentName}</p>
                      {awaitsApproval(mentee) && (
                        <span className="flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                          <BellRing size={12} />
                          {t("طلب بانتظار موافقتك", "Request waiting for your approval")}
                        </span>
                      )}
                    </div>
                    <div className="mt-1">
                      <PrivilegeChips privileges={mentee} />
                    </div>
                    {mentee.today && (
                      <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                        {t("اليوم:", "Today:")} {formatPlans(mentee.today.completedPlansCount)} ·{" "}
                        {formatSessions(mentee.today.completedSessionsCount)} ·{" "}
                        {formatUsage(mentee.today.productiveMinutes)} {t("مذاكرة", "studying")}
                      </p>
                    )}
                  </div>
                  <ChevronLeft
                    size={18}
                    className="shrink-0 text-zinc-400 transition rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-300"
                  />
                </Link>
                {mentee.unlockCode && (
                  <UnlockCodePanel
                    compact
                    code={mentee.unlockCode}
                    expiresAt={mentee.unlockCodeExpiresAt}
                    studentName={mentee.studentName}
                  />
                )}
              </li>
              ),
            )}
          </ul>
        )}
      </section>
    </div>
  );
};

export default MenteesSettingsPage;
