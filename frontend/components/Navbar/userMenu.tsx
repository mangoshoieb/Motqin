"use client";

import Link from "next/link";
import {
  User,
  Palette,
  Settings,
  CreditCard,
  LogOut,
  ChevronRight,
  CloudUpload,
  Table2,
  LayoutDashboard,
  Mail,
  MessageSquareWarning,
  type LucideIcon,
  Headset,
} from "lucide-react";
import { isManager, isTeacherAccount } from "@/app/lib/payments";
import { useTrackingAccess } from "@/app/hooks/useTrackingAccess";
import { useRef, useState } from "react";
import ThemeSubMenu from "../Navbar/ThemeMenu";
import { useLogout } from "@/app/hooks/useLogout";
import { useAuth } from "@/app/(public)/context/auth.context";
import { shortName } from "@/app/lib/user";
import UserAvatar from "@/components/ui/UserAvatar";
import { GUEST_FREE_USES, useGuestStore } from "@/app/lib/guest.store";
import { authReturnPath } from "@/app/lib/auth-gate.store";
import { usePathname } from "next/navigation";

import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";
// Trial status + the way out of it, pinned to the top of a guest's menu.
function GuestUpgradeCard({ onNavigate }: { onNavigate: () => void }) {
  const remaining = useGuestStore((s) => s.remaining);
  const pathname = usePathname();
  const { t } = useI18n();
  const counters = remaining
    ? [
        { label: t("جلسات مذاكرة", "Study sessions"), value: remaining.studySessions },
        { label: t("مراجعات متباعدة", "Spaced reviews"), value: remaining.spacedRepetitionSessions },
      ]
    : [];

  return (
    <div className="m-3 rounded-2xl bg-gradient-to-br from-blue-600 dark:from-blue-800 to-indigo-600 dark:to-indigo-800 p-4 text-white shadow-lg shadow-blue-600/20">
      <div className="flex items-center gap-2 font-bold">
        <CloudUpload size={18} />
        {t("احفظ تقدّمك", "Save your progress")}
      </div>
      <p className="mt-1 text-xs leading-5 text-blue-100">
        {t(
          "أنت تجرّب متقن كزائر. أنشئ حسابك وكل ما أنجزته ينتقل معك.",
          "You're trying Motqin as a guest. Create your account and everything you've done comes with you.",
        )}
      </p>

      {counters.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {counters.map((c) => (
            <div key={c.label} className="rounded-xl bg-white/15 px-2.5 py-2">
              <div className="text-[11px] text-blue-100">{c.label}</div>
              <div className="font-bold tabular-nums">
                {c.value} <span className="text-xs font-normal text-blue-100">/ {GUEST_FREE_USES}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Link
        href="/sign-up"
        onClick={() => {
          authReturnPath.set(pathname);
          onNavigate();
        }}
        className="mt-3 flex h-9 items-center justify-center rounded-xl bg-white text-sm font-bold text-blue-700 transition hover:bg-blue-50 dark:hover:bg-blue-500/10"
      >
        {t("إنشاء حساب مجاني", "Create a free account")}
      </Link>
    </div>
  );
}

type UserMenuProps = {
  isOpen: boolean;
  onClose: () => void;
};

type MenuItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  hasSubMenu?: boolean;
};

// The distraction blocker (/focus) is reached from the home page's magic
// section now; notifications live in settings.
const menuItemsFor = (isTeacher: boolean): MenuItem[] => [
  {
    label: tx("الملف الشخصي", "Profile"),
    href: "/profile",
    icon: User,
  },
  {
    label: tx("العروض والمحفظة", "Plans & wallet"),
    href: "/subscription",
    icon: CreditCard,
  },
  {
    label: tx("المظهر", "Appearance"),
    href: "#",
    icon: Palette,
    hasSubMenu: true,
  },
  {
    label: tx("الإعدادات", "Settings"),
    href: "/settings",
    icon: Settings,
  },
  // Teachers get a contact page; students and mentors send suggestions and
  // report problems.
  isTeacher
    ? { label: tx("تواصل معنا", "Contact us"), href: "/contact", icon: Headset }
    : { label: tx("الاقتراحات والمشاكل", "Feedback & issues"), href: "/feedback", icon: MessageSquareWarning },
];

export default function UserMenu({ isOpen, onClose }: UserMenuProps) {
  const { user, isGuest } = useAuth();
  const { t } = useI18n();
  // Teachers, and anyone a teacher added as an assistant.
  const { canEnter: canUseTracking } = useTrackingAccess();
  const displayName = shortName(user?.fullName);
  // Phone-registered users get a synthetic "@motqin.internal" email — show
  // the phone number for them instead. Guests have neither.
  const contact = isGuest
    ? t("حساب تجريبي", "Trial account")
    : user?.email && !user.email.endsWith("@motqin.internal")
      ? user.email
      : user?.phoneNumber || user?.email || "";
  const [activeSubMenu, setActiveSubMenu] = useState<"theme" | null>(null);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { mutate: logout, isPending } = useLogout();


  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      onClose();
    }, 250);
  };

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  };
  if (!isOpen) return null;
  return (
    <div
      className="absolute end-0 top-14 z-50 w-54 sm:w-66 rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900 ltr:origin-top-right rtl:origin-top-left fade-in zoom-in-95 duration-350"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-zinc-800">
        <UserAvatar name={displayName} photoUrl={user?.photoUrl} size={44} />
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-lg">{displayName}</h3>
          {contact && (
            <p dir="ltr" className="truncate text-start text-sm text-zinc-500">{contact}</p>
          )}
        </div>
      </div>

      {isGuest && <GuestUpgradeCard onNavigate={onClose} />}

      {/* Menu */}
      <div className="py-2">
        {canUseTracking && (
          <Link
            href="/tracking-tables"
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-2.5 sm:px-5 sm:py-3 transition hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            <Table2 size={19} />
            <span>{t("جداول المتابعة", "Tracking tables")}</span>
          </Link>
        )}
        {isManager(user) && (
          <Link
            href="/admin/bundles"
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-2.5 sm:px-5 sm:py-3 transition hover:bg-zinc-200 dark:hover:bg-zinc-800"
          >
            <LayoutDashboard size={19} />
            <span>{t("لوحة الإدارة", "Admin dashboard")}</span>
          </Link>
        )}
        {menuItemsFor(isTeacherAccount(user)).map((item) => {
          const Icon = item.icon;
          if (!item.hasSubMenu) {
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="flex items-center justify-between px-4 py-2.5 sm:px-5 sm:py-3 transition hover:bg-zinc-200 dark:hover:bg-zinc-800"
              >
                <div className="flex items-center gap-3">
                  <Icon size={19} />

                  <span>{item.label}</span>
                </div>

                {item.hasSubMenu && <ChevronRight size={18} />}
              </Link>
            );
          } else {
            return (
              <div
                key={item.href}
                className="relative"
                onMouseEnter={() => setActiveSubMenu("theme")}
                onMouseLeave={() => setActiveSubMenu(null)}
              >
                <button className="flex w-full items-center justify-between px-4 py-2.5 sm:px-5 sm:py-3 transition hover:bg-zinc-100 dark:hover:bg-zinc-800">
                  <div className="flex items-center gap-3">
                    <Palette size={19} />
                    <span>{t("المظهر", "Appearance")}</span>
                  </div>

                  <ChevronRight size={18} />
                </button>

                {activeSubMenu === "theme" && <ThemeSubMenu />}
              </div>
            );
          }
        })}

        <div className="my-2 border-t border-zinc-200 dark:border-zinc-800" />

        <button className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 sm:px-5 sm:py-3 text-red-600 dark:text-red-400 transition hover:bg-red-100 dark:hover:bg-red-950/30"
        onClick={()=> logout()}>
          <LogOut size={19} />
          {t("تسجيل الخروج", "Sign out")}
        </button>
      </div>
    </div>
  );
}
