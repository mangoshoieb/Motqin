"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { useI18n } from "@/app/hooks/useI18n";

const Footer = () => {
  const { t } = useI18n();
  return (
    <footer className="w-full     bg-[var(--background)]">
      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-20 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-20">

          <div className="flex flex-col gap-4 col-span-2">
            <Image
              src="/متقن.svg"
              alt="Motqin Logo"
              width={200}
              height={50}
              priority
            />
            <p className="text-[var(--input-text)] leading-7 text-sm">
             {t("المكان الأنسب لزيادة انتاجيتك وتحسين اداءك.", "The best place to boost your productivity and improve your performance.")}
            </p>
          </div>

          {/* Product */}
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold text-lg">{t("الخدمات", "Services")}</h3>
            <ul className="flex flex-col gap-2 text-[var(--input-text)] text-[15px]">
              {/* <li>
                <Link href="/ai-teacher" className="hover:text-[var(--assistant-text)] transition">
                  {t("المعلم الذكي", "AI teacher")}
                </Link>
              </li> */}
              <li>
                <Link href="/planner/today" className="hover:text-[var(--assistant-text)] transition">
                  {t("المخطط", "Planner")} 
                </Link>
              </li>
              <li>
                <Link href="/subjects" className="hover:text-[var(--assistant-text)] transition">
                  {t("التكرار المتباعد", "Spaced repetition")}    
                    </Link>
              </li>
              <li>
                <Link href="/focus-mode" className="hover:text-[var(--assistant-text)] transition">
                 {t("منع المشتتات", "Distraction blocker")}
                </Link>
              </li>
              <li>
                <Link href="/competitions" className="hover:text-[var(--assistant-text)] transition">
                  {t("المنافسات و التحديات", "Competitions & challenges")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Trust */}
          <div className="flex flex-col gap-3 ">
            <h3 className="font-semibold text-lg">{t("الدعم والثقة", "Support & trust")}</h3>
            <ul className="flex flex-col gap-2 text-[var(--input-text)] text-[15px]">
              <li>
                <Link href="/help-center" className="hover:text-[var(--assistant-text)] transition">
                  {t("مركز المساعدة", "Help center")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[var(--assistant-text)] transition">
                  {t("سياسة الخصوصية", "Privacy policy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[var(--assistant-text)] transition">
                  {t("الشروط والأحكام", "Terms & conditions")}
                </Link>
              </li>
              <li>
                <Link href="/data-deletion" className="hover:text-[var(--assistant-text)] transition">
                  {t("حذف الحساب والبيانات", "Delete account & data")}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[var(--assistant-text)] transition">
                  {t("تواصل معنا", "Contact us")}
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t flex flex-col md:flex-row justify-between items-center text-sm text-gray-400 gap-4">
          <p>© 2026 {t("متقن", "Motqin")}</p>
          <p></p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
