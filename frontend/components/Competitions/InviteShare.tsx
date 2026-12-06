"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Gift, Link2, Ticket, Users } from "lucide-react";
import { formatFriends } from "@/app/constants/competition.constants";
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp } from "react-icons/fa6";
import type { IconType } from "react-icons";
import { toast } from "sonner";
import { cn } from "@/app/lib/utils";
import { useMyInvite } from "@/app/hooks/useCompetitions";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { useAuthGate } from "@/app/lib/auth-gate.store";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
import { toastSuccess } from "@/app/lib/success-toast";

export const inviteHeadline = () => tx("قم بإفادة أصدقائك واربح جوائز تصل إلى 1000 جنيه", "Help your friends and win prizes of up to EGP 1,000");

// The page's origin, read on the client only (empty while server-rendering).
const subscribeNever = () => () => {};
const useOrigin = () =>
  useSyncExternalStore(
    subscribeNever,
    () => window.location.origin,
    () => "",
  );

// The student's invite code and link (GET /competition/my-invite), and how
// many friends have joined with it. The link is built from the code and this
// site's own address, so it opens this deployment's signup; the server's
// inviteLink (a fixed domain, for now) is only a fallback.
export const useInvite = () => {
  const { data: invite } = useMyInvite();
  const origin = useOrigin();
  const code = invite?.invitationCode ?? "";
  const rawLink = invite?.inviteLink ?? "";
  const link =
    code && origin
      ? `${origin}/sign-up?inviterCode=${encodeURIComponent(code)}`
      : rawLink.startsWith("/")
        ? origin
          ? `${origin}${rawLink}`
          : ""
        : rawLink;
  return {
    code,
    link,
    invitedCount: invite?.invitedCount ?? null,
  };
};

// A read-only value with a copy button; the icon turns into a check for a
// moment after copying.
function CopyField({
  label,
  value,
  icon,
  copiedMessage,
  className,
  valueClassName,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  copiedMessage: string;
  className?: string;
  valueClassName?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(copiedMessage);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(tx("تعذر النسخ، انسخه يدويًا", "Couldn't copy; copy it by hand"));
    }
  };

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 py-1.5 pe-1.5 ps-3 dark:border-zinc-700 dark:bg-zinc-800/60",
        className,
      )}
    >
      <span className="shrink-0 text-zinc-400" aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[11px] leading-tight text-zinc-400 dark:text-zinc-500">{label}</span>
        <span
          dir="ltr"
          className={cn(
            "min-w-0 truncate text-end text-sm text-zinc-700 dark:text-zinc-200",
            valueClassName,
          )}
        >
          {value || "…"}
        </span>
      </span>
      <button
        type="button"
        onClick={() => void copy()}
        disabled={!value}
        title={tx(`نسخ ${label}`, `Copy ${label}`)}
        className={cn(
          "flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50",
          copied
            ? "bg-emerald-600 dark:bg-emerald-700 text-white"
            : "bg-blue-600 dark:bg-blue-700 text-white hover:bg-blue-700 dark:hover:bg-blue-800",
        )}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? tx("تم النسخ", "Copied") : tx("نسخ", "Copy")}
      </button>
    </div>
  );
}

const shareMessage = (link: string, code: string) =>
  tx(
    `ذاكر بذكاء مع متقن 📚 وانضم للمسابقات واربح جوائز!\nسجّل من الرابط: ${link}${code ? `\nأو استخدم كود الدعوة: ${code}` : ""}`,
    `Study smart with Motqin 📚 and join the competitions to win prizes!\nSign up from the link: ${link}${code ? `\nor use the invite code: ${code}` : ""}`,
  );

// Facebook and WhatsApp take the link in a share URL. Instagram and TikTok
// have no web share URL, so they go through the phone's share sheet when
// there is one, and otherwise copy the message and open the site to paste it.
type ShareTarget = { url?: (link: string, message: string) => string; site?: string };

const SOCIALS: {
  key: string;
  label: string;
  Icon: IconType;
  className: string;
  target: ShareTarget;
}[] = [
  {
    key: "facebook",
    get label() { return tx("فيسبوك", "Facebook"); },
    Icon: FaFacebookF,
    className: "bg-[#1877F2] hover:bg-[#166fe0]",
    target: { url: (link) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` },
  },
  {
    key: "whatsapp",
    get label() { return tx("واتساب", "WhatsApp"); },
    Icon: FaWhatsapp,
    className: "bg-[#25D366] hover:bg-[#20bd5a]",
    target: { url: (_, message) => `https://wa.me/?text=${encodeURIComponent(message)}` },
  },
  {
    key: "instagram",
    get label() { return tx("إنستجرام", "Instagram"); },
    Icon: FaInstagram,
    className: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:brightness-110",
    target: { site: "https://www.instagram.com/" },
  },
  {
    key: "tiktok",
    get label() { return tx("تيك توك", "TikTok"); },
    Icon: FaTiktok,
    className: "bg-zinc-900 hover:bg-black dark:bg-zinc-950 dark:ring-1 dark:ring-zinc-700",
    target: { site: "https://www.tiktok.com/" },
  },
];

const share = async (target: ShareTarget, label: string, link: string, code: string) => {
  if (!link) return;
  const message = shareMessage(link, code);

  if (target.url) {
    window.open(target.url(link, message), "_blank", "noopener,noreferrer");
    return;
  }

  if (navigator.share) {
    try {
      await navigator.share({ title: tx("متقن", "Motqin"), text: message });
      return;
    } catch (error) {
      // Closing the sheet isn't a failure; anything else falls back to copying.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }

  // Open the tab before awaiting the clipboard, or the browser blocks the popup.
  window.open(target.site, "_blank", "noopener,noreferrer");
  try {
    await navigator.clipboard.writeText(message);
    toastSuccess(`تم نسخ رسالة الدعوة، الصقها في ${label}`, `Invite message copied; paste it in ${label}`);
  } catch {
    toast.error(tx("تعذر النسخ، انسخ رابط الدعوة يدويًا", "Couldn't copy; copy the invite link by hand"));
  }
};

// The full invite panel: headline, link + code on one line, and the four
// share targets underneath.
export const InviteSharePanel = () => {
  const { t } = useI18n();
  const { code, link, invitedCount } = useInvite();
  // Guests have no invite code (my-invite answers 403 registration_required).
  const isGuest = useAuthKind() === "guest";
  const openGate = useAuthGate((state) => state.open);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 dark:from-amber-500 to-orange-500 dark:to-orange-700 text-white shadow-lg shadow-orange-500/30"
          aria-hidden
        >
          <Gift size={28} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-snug text-zinc-900 dark:text-zinc-100 sm:text-xl">
            {inviteHeadline()}
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {t("شارك رابط الدعوة أو الكود الخاص بك مع أصدقائك", "Share your invite link or code with your friends")}
          </p>
        </div>

        {/* How many have joined so far (GET /competition/my-invite). */}
        {invitedCount !== null && (
          <div className="flex shrink-0 items-center gap-2.5 rounded-2xl bg-emerald-50 px-4 py-2.5 dark:bg-emerald-950/30">
            <Users size={20} className="text-emerald-600 dark:text-emerald-400" aria-hidden />
            <div className="leading-tight">
              <p className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {invitedCount}
              </p>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                {invitedCount === 0 ? t("لم ينضم أحد بعد", "Nobody has joined yet") : t(`انضم ${formatFriends(invitedCount)} بدعوتك`, `${formatFriends(invitedCount)} joined from your invite`)}
              </p>
            </div>
          </div>
        )}
      </div>
      {isGuest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-zinc-300 px-4 py-3.5 dark:border-zinc-700">
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{t("أنشئ حسابك لتحصل على كود دعوة", "Create your account to get an invite code")}</p>
          <button
            type="button"
            onClick={() => openGate({ kind: "registration_required" })}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
          >
            {t("إنشاء حساب", "Sign up")}
          </button>
        </div>
      )}

      {!isGuest && (
      <>
      {/* Line 1: the link and the code */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <CopyField
          label={t("رابط الدعوة", "Invite link")}
          value={link}
          icon={<Link2 size={16} />}
          copiedMessage={t("تم نسخ رابط الدعوة", "Invite link copied")}
          className="sm:flex-1"
        />
        <CopyField
          label={t("كود الدعوة", "Invite code")}
          value={code}
          icon={<Ticket size={16} />}
          copiedMessage={t("تم نسخ كود الدعوة", "Invite code copied")}
          className="sm:w-72"
          valueClassName="font-mono font-bold tracking-widest text-zinc-900 dark:text-zinc-100"
        />
      </div>

      {/* Line 2: share targets */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SOCIALS.map(({ key, label, Icon, className, target }) => (
          <button
            key={key}
            type="button"
            onClick={() => void share(target, label, link, code)}
            disabled={!link}
            className={cn(
              "flex items-center justify-center gap-2 rounded-2xl px-3 py-3.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60",
              className,
            )}
          >
            <Icon size={18} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      </>
      )}
    </div>
  );
};
