"use client";

import { useState } from "react";
import Link from "next/link";
import { Info, Lock, LockOpen, RotateCcw, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { useInviteMentor, useMyMentors } from "@/app/hooks/useMentorship";
import { mentorshipErrorMessage } from "@/app/lib/mentorship";
import { EMPTY_PHONE, phoneRequiredMessage, PhoneValue, phoneForApi } from "@/app/lib/phone";
import PhoneField from "@/components/auth/PhoneField";
import { formatClock, parseUtc } from "@/app/lib/distraction-blocker";
import { isAuthGateError } from "@/app/lib/api-error";
import { MAX_MENTORS } from "@/app/constants/mentorship.constants";
import { MentorCard } from "@/components/Settings/Mentors/MentorCard";
import { SignUpToUse } from "@/components/Settings/Mentors/SignUpToUse";
import { useI18n } from "@/app/hooks/useI18n";
import { toastSuccess } from "@/app/lib/success-toast";

const MentorsSettingsPage = () => {
  const { t } = useI18n();
  const authKind = useAuthKind();
  const { data, isLoading, isError, refetch } = useMyMentors();
  const inviteMentor = useInviteMentor();

  const [phone, setPhone] = useState<PhoneValue>(EMPTY_PHONE);
  const [error, setError] = useState<string | null>(null);

  if (authKind === "guest") {
    return (
      <SignUpToUse
        title={t("المشرفون", "Mentors")}
        message={t("أنشئ حسابًا مجانيًا لتدعو من تثق به ليتابع أداءك أو إعدادات الحجب.", "Create a free account to invite someone you trust to follow your performance or blocking settings.")}
      />
    );
  }

  if (isLoading || authKind === "none") {
    return <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("جاري التحميل...", "Loading...")}</p>;
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-red-600 dark:text-red-400">{t("تعذر تحميل المشرفين", "Couldn't load the mentors")}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="flex items-center gap-1.5 rounded-full bg-blue-600 dark:bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-800"
        >
          <RotateCcw size={14} />
          {t("إعادة المحاولة", "Try again")}
        </button>
      </div>
    );
  }

  const { mentors, blockerLock } = data;
  const atLimit = mentors.length >= MAX_MENTORS;
  const lockHolder = mentors.find((m) => m.status === "Active" && m.canLockBlocker) ?? null;
  const unlockedUntil = parseUtc(blockerLock.unlockedUntil);

  const invite = async () => {
    // Any country: "+" + the picked code + the number as typed.
    const normalized = phoneForApi(phone);
    if (!normalized) {
      setError(phoneRequiredMessage());
      return;
    }
    setError(null);
    try {
      const mentor = await inviteMentor.mutateAsync(normalized);
      setPhone(EMPTY_PHONE);
      toastSuccess(`أُرسلت الدعوة إلى ${mentor.mentorName}`, `Invitation sent to ${mentor.mentorName}`);
    } catch (err) {
      if (!isAuthGateError(err)) setError(mentorshipErrorMessage(err));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">{t("المشرفون", "Mentors")}</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {t("ادعُ من تثق به ليتابعك. أنت من يختار ما يراه كل مشرف.", "Invite someone you trust to follow you. You choose what each mentor sees.")}
        </p>
      </div>

      <div className="flex gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <Info size={18} className="mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          {t(
            "تشغيل صلاحية يسري فورًا، أما إيقافها أو إنهاء المتابعة فيحتاج موافقة المشرف. المشرف اتفاقك مع نفسك الآن، حتى لا تلغيه في لحظة ملل.",
            "Turning a permission on applies right away; turning it off or ending the link needs the mentor's approval. A mentor is a deal you make with yourself now, so you don't cancel it in a bored moment.",
          )}
        </p>
      </div>

      {/* Lock state, so the student knows why the blocker refuses changes. */}
      {blockerLock.locked && lockHolder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-200">
          <p className="flex items-center gap-2 font-semibold">
            <Lock size={16} className="shrink-0" />
            {t(`إعدادات الحجب مقفلة بواسطة ${lockHolder.mentorName}`, `Blocking settings are locked by ${lockHolder.mentorName}`)}
          </p>
          <Link
            href="/focus"
            className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-violet-700 shadow-sm transition hover:bg-violet-100 dark:hover:bg-violet-500/15 dark:bg-violet-950 dark:text-violet-300"
          >
            {t("اطلب رمزًا لفتحها", "Ask for a code to unlock them")}
          </Link>
        </div>
      )}
      {!blockerLock.locked && lockHolder && unlockedUntil && (
        <p className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <LockOpen size={16} className="shrink-0" />
          {t(`إعدادات الحجب مفتوحة للتعديل حتى ${formatClock(unlockedUntil)}`, `Blocking settings are open for editing until ${formatClock(unlockedUntil)}`)}
        </p>
      )}

      {/* Invite */}
      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300">
            <UserPlus size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("دعوة مشرف", "Invite a mentor")}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {t("برقم هاتفه المسجّل في متقن. تظهر الدعوة في صفحته حتى يقبلها أو يرفضها.", "By their registered Motqin phone number. The invitation shows on their page until they accept or decline.")}
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void invite();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-start"
        >
          <div className="min-w-0 flex-1">
            <PhoneField
              label={t("رقم هاتف المشرف", "Mentor's phone number")}
              value={phone}
              onChange={(next) => {
                setPhone(next);
                setError(null);
              }}
              disabled={atLimit}
              error={error ?? undefined}
            />
          </div>
          <button
            type="submit"
            disabled={atLimit || !phone.number.trim() || inviteMentor.isPending}
            className="h-14 shrink-0 sm:mt-3 rounded-2xl bg-blue-600 dark:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 dark:hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {inviteMentor.isPending ? t("جاري الإرسال...", "Sending...") : t("إرسال الدعوة", "Send the invitation")}
          </button>
        </form>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {t(`${mentors.length} / ${MAX_MENTORS} مشرفين، والدعوات المعلّقة منهم`, `${mentors.length} / ${MAX_MENTORS} mentors, pending invitations included`)}
        </p>
      </section>

      {/* Mentors */}
      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300">
            <UsersRound size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-zinc-900 dark:text-zinc-100">{t("مشرفوك", "Your mentors")}</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {t("مشرف واحد فقط يمكنه حمل قفل الحجب.", "Only one mentor can hold the blocking lock.")}
            </p>
          </div>
        </div>

        {mentors.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            {t("لم تدعُ أي مشرف بعد. ادعُ أحد والديك أو معلمك أو صديقًا تثق به.", "You haven't invited a mentor yet. Invite a parent, a teacher or a friend you trust.")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {mentors.map((mentor) => (
              <MentorCard
                key={mentor.id}
                mentor={mentor}
                lockHolder={lockHolder && lockHolder.id !== mentor.id ? lockHolder : null}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default MentorsSettingsPage;
