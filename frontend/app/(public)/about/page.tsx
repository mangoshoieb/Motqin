"use client";

import Image from "next/image";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

const features = [
  {
    icon: "🧠",
    get title() { return tx("المعلم الذكي", "AI teacher"); },
    get description() { return tx("شرح الدروس، الإجابة عن الأسئلة، وتقديم المحتوى بطريقة تناسب مستوى كل متعلم.", "Explains lessons, answers questions, and presents content to fit each learner's level."); },
  },
  {
    icon: "📅",
    get title() { return tx("المخطط الذكي", "Smart planner"); },
    get description() { return tx("تنظيم الدراسة، جدولة المهام، وإضافة جلسات المراجعة تلقائياً.", "Organizes study, schedules tasks, and adds review sessions automatically."); },
  },
  {
    icon: "🎯",
    get title() { return tx("نظام التركيز", "Focus system"); },
    get description() { return tx("تقليل المشتتات ومساعدة المتعلم على الالتزام بجلسات الدراسة.", "Cuts distractions and helps the learner stick to study sessions."); },
  },
  {
    icon: "📈",
    get title() { return tx("متابعة الأداء", "Performance tracking"); },
    get description() { return tx("تحليل النتائج، اكتشاف نقاط الضعف، وعرض تقدم المتعلم بمرور الوقت.", "Analyzes results, finds weak points, and shows the learner's progress over time."); },
  },
  {
    icon: "🏆",
    get title() { return tx("التحديات", "Challenges"); },
    get description() { return tx("زيادة الحماس من خلال الإنجازات والتحديات والمنافسات بين المتعلمين.", "Builds motivation through achievements, challenges and competitions between learners."); },
  },
];

const values = () =>
  [
    tx("الابتكار", "Innovation"),
    tx("التركيز", "Focus"),
    tx("التعلم المستمر", "Lifelong learning"),
    tx("الخصوصية", "Privacy"),
    tx("سهولة الاستخدام", "Ease of use"),
    tx("الجودة", "Quality"),
  ];

const technologies = [
  "React",
  "Next.js",
  "Tailwind CSS",
  ".NET",
  "AI",
];

export default function AboutPage() {
  const { t } = useI18n();
  return (
    <main
      className="min-h-screen bg-[var(--surface)] py-12 px-5"
    >
      <div className="max-w-7xl mx-auto">

        {/* Hero */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 md:p-12 mb-10 text-center">
          <Image
            src="/متقن.svg"
            alt={t("متقن", "Motqin")}
            width={220}
            height={70}
            className="mx-auto mb-8"
          />

          <h1 className="text-4xl font-bold mb-6">
            {t("عن متقن", "About Motqin")}
          </h1>

          <p className="text-gray-600 dark:text-zinc-400 text-lg leading-9 max-w-4xl mx-auto">
            {t(
              "متقن هو منصة تعليمية ذكية تهدف إلى مساعدة المتعلمين على الدراسة بفاعلية أكبر من خلال الذكاء الاصطناعي، وإدارة الوقت، وتعزيز التركيز، وتتبع الأداء الأكاديمي في مكان واحد.",
              "Motqin is a smart learning platform that helps learners study more effectively with AI, time management, better focus and academic performance tracking, all in one place.",
            )}
          </p>
        </section>

        {/* Statistics */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-10">

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 text-center shadow-sm">
            <h2 className="text-4xl mb-2">🧠</h2>
            <h3 className="font-bold text-xl">AI</h3>
            <p className="text-gray-500">{t("معلم ذكي", "AI teacher")}</p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 text-center shadow-sm">
            <h2 className="text-4xl mb-2">📚</h2>
            <h3 className="font-bold text-xl">5+</h3>
            <p className="text-gray-500">{t("أنظمة مترابطة", "Connected systems")}</p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 text-center shadow-sm">
            <h2 className="text-4xl mb-2">🎯</h2>
            <h3 className="font-bold text-xl">100%</h3>
            <p className="text-gray-500">{t("التركيز على المتعلم", "Learner-focused")}</p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 text-center shadow-sm">
            <h2 className="text-4xl mb-2">⚡</h2>
            <h3 className="font-bold text-xl">24/7</h3>
            <p className="text-gray-500">{t("متاح دائماً", "Always available")}</p>
          </div>

        </section>

        {/* Vision & Mission */}
        <section className="grid lg:grid-cols-2 gap-6 mb-10">

          <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8">
            <h2 className="text-2xl font-bold mb-5">
              {t("رؤيتنا", "Our vision")}
            </h2>

            <p className="leading-9 text-gray-600 dark:text-zinc-400">
              {t(
                "نسعى إلى بناء بيئة تعليمية حديثة تساعد المتعلمين على تحقيق أفضل أداء أكاديمي من خلال دمج الذكاء الاصطناعي مع أحدث أساليب التعلم وإدارة الوقت.",
                "We aim to build a modern learning environment that helps learners reach their best academic performance by combining AI with the latest learning and time-management methods.",
              )}
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8">
            <h2 className="text-2xl font-bold mb-5">
              {t("رسالتنا", "Our mission")}
            </h2>

            <p className="leading-9 text-gray-600 dark:text-zinc-400">
              {t(
                "تمكين المتعلمين من التعلم بذكاء، وتنظيم الدراسة، وتقليل التشتت، وتحويل المذاكرة إلى تجربة أكثر متعة وإنتاجية.",
                "Helping learners learn smartly, organize their study, cut distractions, and turn studying into a more enjoyable and productive experience.",
              )}
            </p>
          </div>

        </section>

        {/* Features */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-8 text-center">
            {t("لماذا متقن؟", "Why Motqin?")}
          </h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">

            {features.map((feature) => (
              <div
                key={feature.title}
                className="border rounded-2xl p-6 hover:shadow-md transition"
              >
                <div className="text-4xl mb-4">
                  {feature.icon}
                </div>

                <h3 className="font-bold text-xl mb-3">
                  {feature.title}
                </h3>

                <p className="text-gray-600 dark:text-zinc-400 leading-8">
                  {feature.description}
                </p>
              </div>
            ))}

          </div>

        </section>

        {/* Difference */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-6">
            {t("لماذا يختلف متقن؟", "What makes Motqin different?")}
          </h2>

          <p className="leading-9 text-gray-600 dark:text-zinc-400 text-lg">
            {t(
              "معظم التطبيقات التعليمية تقدم أدوات منفصلة مثل التقويم أو الاختبارات أو الملاحظات، بينما يجمع متقن جميع هذه الأدوات في نظام واحد مترابط.",
              "Most learning apps offer separate tools like a calendar, quizzes or notes, while Motqin brings all of them together in one connected system.",
            )}
          </p>

          <br />

          <p className="leading-9 text-gray-600 dark:text-zinc-400 text-lg">
            {t(
              "عند دراسة درس جديد يستطيع المعلم الذكي شرح المحتوى، ثم إنشاء اختبار مناسب، وبعدها يضيف المخطط الذكي مواعيد المراجعة تلقائياً، ويقوم نظام التركيز بمساعدتك على إتمام جلسة الدراسة دون تشتيت، بينما يتابع النظام تقدمك ويقدم توصيات لتحسين أدائك.",
              "When you study a new lesson, the AI teacher can explain the content and then build a fitting quiz; the smart planner then adds review dates automatically, and the focus system helps you finish the study session without distraction, while the app follows your progress and suggests ways to improve.",
            )}
          </p>

        </section>

        {/* Timeline */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-10 text-center">
            {t("كيف يعمل؟", "How does it work?")}
          </h2>

          <div className="grid md:grid-cols-4 gap-6 text-center">

            {[
              t("أنشئ حسابك", "Create your account"),
              t("أضف المواد الدراسية", "Add your subjects"),
              t("ابدأ التعلم مع المعلم الذكي", "Start learning with the AI teacher"),
              t("تابع تقدمك وحقق أهدافك", "Follow your progress and reach your goals"),
            ].map((step, index) => (
              <div
                key={step}
                className="border rounded-2xl p-6"
              >
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-4">
                  {index + 1}
                </div>

                <p className="font-semibold leading-8">
                  {step}
                </p>
              </div>
            ))}

          </div>

        </section>

        {/* Values */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-8 text-center">
            {t("قيمنا", "Our values")}
          </h2>

          <div className="flex flex-wrap justify-center gap-4">

            {values().map((value) => (
              <span
                key={value}
                className="px-6 py-3 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 font-semibold"
              >
                {value}
              </span>
            ))}

          </div>

        </section>

        {/* Technologies */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-8 text-center">
            {t("التقنيات المستخدمة", "Technologies we use")}
          </h2>

          <div className="flex flex-wrap justify-center gap-4">

            {technologies.map((tech) => (
              <div
                key={tech}
                className="border rounded-xl px-6 py-3 font-semibold"
              >
                {tech}
              </div>
            ))}

          </div>

        </section>

        {/* Team */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 mb-10">

          <h2 className="text-3xl font-bold mb-8 text-center">
            {t("فريق العمل", "The team")}
          </h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">

            {[
              "Frontend Developer",
              "Backend Developer",
              "AI Engineer",
              "UI / UX Designer",
            ].map((role) => (
              <div
                key={role}
                className="border rounded-2xl p-6 text-center"
              >
                <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-zinc-800 mx-auto mb-4 flex items-center justify-center text-3xl">
                  👤
                </div>

                <h3 className="font-bold">
                  {t("اسم العضو", "Member name")}
                </h3>

                <p className="text-gray-500 mt-2">
                  {role}
                </p>
              </div>
            ))}

          </div>

        </section>

        {/* Contact */}
        <section className="bg-white dark:bg-zinc-900 rounded-3xl shadow-sm p-8 text-center">

          <h2 className="text-3xl font-bold mb-6">
            {t("تواصل معنا", "Contact us")}
          </h2>

          <p className="text-gray-600 dark:text-zinc-400 leading-9 max-w-3xl mx-auto">
            {t(
              "إذا كانت لديك أي استفسارات أو اقتراحات لتحسين منصة متقن، يسعدنا التواصل معك والاستماع إلى آرائك.",
              "If you have any questions or ideas to improve Motqin, we'd be glad to hear from you.",
            )}
          </p>

          <div className="mt-8 space-y-3">

            <p>
              📧 support@motqin.com
            </p>

            <p>
              🌐 www.motqin.com
            </p>

          </div>

        </section>

      </div>
    </main>
  );
}