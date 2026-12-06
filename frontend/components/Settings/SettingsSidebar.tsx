"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { useIncomingMentorRequests, useMentees } from "@/app/hooks/useMentorship";
import { awaitsApproval } from "@/app/lib/mentorship";
import {
  Settings as SettingsIcon,
  Palette,
  UserCog,
  CalendarClock,
  ListChecks,
  Bot,
  Bell,
  CreditCard,
  ShieldOff,
  UsersRound,
  GraduationCap,
  UserCheck,
  Handshake,
  Gauge,
  ReceiptText,
  BadgePercent,
  type LucideIcon,
} from "lucide-react";
import { useTrackingAccess } from "@/app/hooks/useTrackingAccess";
import { useAuth } from "@/app/(public)/context/auth.context";
import { useAuthKind } from "@/app/hooks/useAuthKind";
import { useMyPartnerReport } from "@/app/hooks/usePayments";
import { isTeacherAccount } from "@/app/lib/payments";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

interface SettingsNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  external?: boolean; // navigates away from the settings shell entirely
  // Highlighted on this exact page only (its sub-pages have items of their own).
  exact?: boolean;
  // A small heading above the item, starting a section.
  section?: string;
  // Shown only to some users (teachers, assistants, partners).
  show?: (access: { isTeacher: boolean; assists: boolean; isPartner: boolean }) => boolean;
}

const navItems: SettingsNavItem[] = [
  { get label() { return tx("عام", "General"); }, href: "/settings", icon: SettingsIcon },
  { get label() { return tx("المظهر", "Appearance"); }, href: "/settings/appearance", icon: Palette },
  { get label() { return tx("الحساب", "Account"); }, href: "/settings/account", icon: UserCog },
  { get label() { return tx("تفضيلات المخطط", "Planner preferences"); }, href: "/settings/planner", icon: CalendarClock },
  { get label() { return tx("تفضيلات متقن", "Motqin preferences"); }, href: "/settings/quiz", icon: ListChecks },
  { get label() { return tx("تفضيلات دليل", "Dalil preferences"); }, href: "/settings/ai-teacher", icon: Bot },
  { get label() { return tx("منع المشتتات", "Distraction blocker"); }, href: "/settings/blocker", icon: ShieldOff },
  { get label() { return tx("المشرفون", "Mentors"); }, href: "/settings/mentors", icon: UsersRound },
  { get label() { return tx("متعلميّ", "My learners"); }, href: "/settings/mentees", icon: GraduationCap },
  {
    get label() { return tx("مساعدو الجداول", "Table assistants"); },
    href: "/settings/assistants",
    icon: UserCheck,
    show: ({ isTeacher }) => isTeacher,
  },
  {
    get label() { return tx("أساعد المعلمين", "Teachers I assist"); },
    href: "/settings/assisting",
    icon: Handshake,
    show: ({ assists }) => assists,
  },
  { get label() { return tx("الإشعارات", "Notifications"); }, href: "/settings/notifications", icon: Bell },
  { get label() { return tx("باقتي وحدودها", "My plan and limits"); }, href: "/settings/billing/limits", icon: Gauge, get section() { return tx("الاشتراك والمحفظة", "Subscription and wallet"); } },
  { get label() { return tx("سجل المعاملات", "Transactions"); }, href: "/settings/billing/transactions", icon: ReceiptText },
  {
    get label() { return tx("مبيعاتي", "My sales"); },
    href: "/settings/sales",
    icon: BadgePercent,
    show: ({ isPartner }) => isPartner,
  },
  { get label() { return tx("العروض والباقات", "Offers and plans"); }, href: "/subscription", icon: CreditCard, external: true },
];

// What's waiting on the user as a mentor: requests to answer, changes to
// approve, and unlock codes to read out.
const useMenteesBadge = () => {
  const { data: incoming } = useIncomingMentorRequests();
  const { data: mentees } = useMentees({ poll: false });
  return (
    (incoming?.length ?? 0) +
    (mentees?.filter((mentee) => awaitsApproval(mentee) || mentee.unlockCode).length ?? 0)
  );
};

export const SettingsSidebar = () => {
  const { t } = useI18n();
  const pathname = usePathname();
  const menteesBadge = useMenteesBadge();
  const { isTeacher, links } = useTrackingAccess();
  const { user } = useAuth();
  // The sales page is for teacher accounts linked to a partner; the rest get
  // not_a_partner (null here).
  const partnerCheck = useAuthKind() === "user" && isTeacherAccount(user);
  const { data: partner } = useMyPartnerReport("", "", partnerCheck);
  const access = { isTeacher, assists: links.length > 0, isPartner: !!partner };

  return (
    <nav className="flex flex-col gap-1 rounded-2xl bg-white border border-zinc-200 p-3 dark:bg-zinc-900 dark:border-zinc-800">
      {navItems.filter((item) => !item.show || item.show(access)).map((item) => {
        const Icon = item.icon;
        // Sub-pages (a student's detail) keep their section highlighted.
        const isActive =
          !item.external &&
          (pathname === item.href ||
            (!item.exact && item.href !== "/settings" && pathname.startsWith(`${item.href}/`)));
        const badge = item.href === "/settings/mentees" ? menteesBadge : 0;

        return (
          <div key={item.href} className="contents">
          {item.section && (
            <p className="mt-3 border-t border-zinc-100 px-4 pt-3 text-[11px] font-bold text-zinc-400 dark:border-zinc-800">
              {item.section}
            </p>
          )}
          <Link
            href={item.href}
            className={cn(
              "flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition",
              isActive
                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            )}
          >
            <Icon size={18} />
            {item.label}
            {badge > 0 && (
              <span className="ms-auto flex min-w-5 items-center justify-center rounded-full bg-blue-600 dark:bg-blue-700 px-1.5 text-[11px] font-bold text-white">
                {badge}
              </span>
            )}
          </Link>
          </div>
        );
      })}
    </nav>
  );
};
