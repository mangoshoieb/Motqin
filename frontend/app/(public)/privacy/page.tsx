import { ShieldCheck } from "lucide-react";
import LegalPage, { type LegalSection } from "@/components/Legal/LegalPage";
import { serverLanguage } from "@/app/lib/server-language";

export const generateMetadata = async () =>
  (await serverLanguage()) === "en"
    ? { title: "Privacy policy | Motqin", description: "How Motqin collects, uses and protects user data." }
    : {
        title: "سياسة الخصوصية | متقن", // i18n-ok
        description: "كيف يجمع تطبيق متقن بيانات المستخدمين ويستخدمها ويحميها.", // i18n-ok
      };

// i18n-file-ok: the Arabic page; its English twin is sectionsEn below.
const sections: LegalSection[] = [
  {
    id: "info",
    title: "1. المعلومات التي نجمعها",
    content: (
      <>
        <p>قد نقوم بجمع المعلومات التالية عند استخدام تطبيق متقن:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>رقم الهاتف.</li>
          <li>الاسم.</li>
          <li>بيانات تسجيل الدخول عبر Google أو Facebook.</li>
          <li>المواد الدراسية والخطط الدراسية.</li>
          <li>نتائج الاختبارات ومستوى التقدم الدراسي.</li>
          <li>إعدادات التطبيق والتفضيلات الشخصية.</li>
        </ul>
      </>
    ),
  },
  {
    id: "usage",
    title: "2. كيفية استخدام المعلومات",
    content: (
      <>
        <p>تستخدم البيانات التي نجمعها للأغراض التالية:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>إنشاء وإدارة حساب المستخدم.</li>
          <li>التحقق من هوية المستخدم.</li>
          <li>تخصيص تجربة التعلم داخل التطبيق.</li>
          <li>متابعة الأداء والتقدم الدراسي.</li>
          <li>تحسين جودة التطبيق وإضافة ميزات جديدة.</li>
          <li>تقديم الدعم الفني عند الحاجة.</li>
        </ul>
      </>
    ),
  },
  {
    id: "sharing",
    title: "3. مشاركة المعلومات",
    content: (
      <>
        <p>نحن لا نقوم ببيع أو تأجير بيانات المستخدمين لأي جهة خارجية.</p>

        <p className="mt-4">قد تتم مشاركة بعض البيانات فقط في الحالات التالية:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>إذا كان ذلك مطلوبًا بموجب القانون.</li>
          <li>عند استخدام خدمات Google أو Facebook لتسجيل الدخول.</li>
          <li>مع الخدمات الضرورية لتشغيل التطبيق بشكل آمن.</li>
        </ul>
      </>
    ),
  },
  {
    id: "security",
    title: "4. حماية البيانات",
    content: (
      <>
        <p>نعمل على حماية بيانات المستخدمين من خلال:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>تشفير الاتصالات باستخدام HTTPS.</li>
          <li>استخدام رموز الوصول (Access Tokens).</li>
          <li>حماية الوصول إلى بيانات المستخدم.</li>
          <li>اتباع أفضل الممارسات الأمنية أثناء تطوير التطبيق.</li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies",
    title: "5. ملفات تعريف الارتباط (Cookies)",
    content: (
      <p>
        قد يستخدم التطبيق ملفات تعريف الارتباط أو تقنيات مشابهة لتحسين تجربة
        الاستخدام وحفظ إعدادات المستخدم.
      </p>
    ),
  },
  {
    id: "retention",
    title: "6. الاحتفاظ بالبيانات",
    content: (
      <p>
        يتم الاحتفاظ بالبيانات طالما كانت ضرورية لتقديم خدمات التطبيق أو حتى
        يطلب المستخدم حذف حسابه، ما لم يتطلب القانون الاحتفاظ بها لفترة أطول.
      </p>
    ),
  },
  {
    id: "rights",
    title: "7. حقوق المستخدم",
    content: (
      <>
        <p>يحق للمستخدم:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>الاطلاع على بياناته الشخصية.</li>
          <li>تعديل بياناته.</li>
          <li>
            طلب حذف حسابه وبياناته — راجع{" "}
            <a href="/data-deletion">صفحة حذف البيانات</a>.
          </li>
          <li>التواصل معنا بشأن أي استفسار يتعلق بالخصوصية.</li>
        </ul>
      </>
    ),
  },
  {
    id: "third-party",
    title: "8. خدمات الطرف الثالث",
    content: (
      <>
        <p>قد يستخدم التطبيق خدمات خارجية مثل:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Google Sign-In</li>
          <li>Facebook Login</li>
        </ul>

        <p className="mt-4">وتخضع هذه الخدمات لسياسات الخصوصية الخاصة بها.</p>
      </>
    ),
  },
  {
    id: "children",
    title: "9. خصوصية الأطفال",
    content: (
      <p>
        تم تصميم متقن لمساعدة المتعلمين على التعلم، ولا نجمع أي بيانات شخصية
        تتجاوز ما هو ضروري لتقديم الخدمة وتحسين تجربة المستخدم.
      </p>
    ),
  },
  {
    id: "updates",
    title: "10. التعديلات على سياسة الخصوصية",
    content: (
      <p>
        قد نقوم بتحديث سياسة الخصوصية من وقت لآخر. سيتم نشر أي تحديث على هذه
        الصفحة مع توضيح تاريخ آخر تعديل.
      </p>
    ),
  },
  {
    id: "contact",
    title: "11. التواصل معنا",
    content: (
      <>
        <p>
          إذا كانت لديك أي استفسارات أو ملاحظات بخصوص سياسة الخصوصية، يمكنك
          التواصل معنا عبر:
        </p>

        <p className="mt-4 font-semibold">
          <a href="mailto:shoiep001@gmail.com">shoiep001@gmail.com</a>
        </p>
      </>
    ),
  },
];

const sectionsEn: LegalSection[] = [
  {
    id: "info",
    title: "1. Information we collect",
    content: (
      <>
        <p>We may collect the following information when you use Motqin:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Phone number.</li>
          <li>Name.</li>
          <li>Sign-in data from Google or Facebook.</li>
          <li>Study subjects and study plans.</li>
          <li>Quiz results and study progress.</li>
          <li>App settings and personal preferences.</li>
        </ul>
      </>
    ),
  },
  {
    id: "usage",
    title: "2. How we use the information",
    content: (
      <>
        <p>We use the data we collect to:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Create and manage the user account.</li>
          <li>Verify the user&apos;s identity.</li>
          <li>Personalize the learning experience in the app.</li>
          <li>Follow performance and study progress.</li>
          <li>Improve the app and add new features.</li>
          <li>Provide technical support when needed.</li>
        </ul>
      </>
    ),
  },
  {
    id: "sharing",
    title: "3. Sharing information",
    content: (
      <>
        <p>We do not sell or rent user data to any third party.</p>

        <p className="mt-4">Some data may be shared only in these cases:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>When the law requires it.</li>
          <li>When Google or Facebook services are used to sign in.</li>
          <li>With services needed to run the app securely.</li>
        </ul>
      </>
    ),
  },
  {
    id: "security",
    title: "4. Protecting data",
    content: (
      <>
        <p>We protect user data by:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Encrypting connections with HTTPS.</li>
          <li>Using access tokens.</li>
          <li>Protecting access to user data.</li>
          <li>Following security best practices while building the app.</li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies",
    title: "5. Cookies",
    content: (
      <p>
        The app may use cookies or similar technologies to improve the experience and save user
        settings.
      </p>
    ),
  },
  {
    id: "retention",
    title: "6. Data retention",
    content: (
      <p>
        Data is kept as long as it is needed to provide the app&apos;s services or until the user asks
        to delete their account, unless the law requires keeping it longer.
      </p>
    ),
  },
  {
    id: "rights",
    title: "7. User rights",
    content: (
      <>
        <p>Users have the right to:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>See their personal data.</li>
          <li>Edit their data.</li>
          <li>
            Ask to delete their account and data — see the{" "}
            <a href="/data-deletion">data deletion page</a>.
          </li>
          <li>Contact us about any privacy question.</li>
        </ul>
      </>
    ),
  },
  {
    id: "third-party",
    title: "8. Third-party services",
    content: (
      <>
        <p>The app may use outside services such as:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Google Sign-In</li>
          <li>Facebook Login</li>
        </ul>

        <p className="mt-4">These services follow their own privacy policies.</p>
      </>
    ),
  },
  {
    id: "children",
    title: "9. Children's privacy",
    content: (
      <p>
        Motqin is built to help learners learn, and we collect no personal data beyond what is needed
        to provide the service and improve the user experience.
      </p>
    ),
  },
  {
    id: "updates",
    title: "10. Changes to this privacy policy",
    content: (
      <p>
        We may update this privacy policy from time to time. Any update will be posted on this page
        with the date of the last change.
      </p>
    ),
  },
  {
    id: "contact",
    title: "11. Contact us",
    content: (
      <>
        <p>If you have any questions or notes about this privacy policy, you can reach us at:</p>

        <p className="mt-4 font-semibold">
          <a href="mailto:shoiep001@gmail.com">shoiep001@gmail.com</a>
        </p>
      </>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="سياسة الخصوصية"
      icon={ShieldCheck}
      updatedAt="1 يوليو 2026"
      sections={sections}
      intro={
        <p>
          نرحب بك في <strong>متقن</strong>. نحن نحترم خصوصية مستخدمينا ونسعى
          لحماية بياناتهم الشخصية. توضح هذه الصفحة كيفية جمع المعلومات
          واستخدامها وحمايتها أثناء استخدام التطبيق.
        </p>
      }
      notice={
        <p>
          باستخدامك لتطبيق <strong>متقن</strong> فإنك توافق على سياسة الخصوصية
          الموضحة في هذه الصفحة.
        </p>
      }
      en={{
        title: "Privacy policy",
        updatedAt: "July 1, 2026",
        sections: sectionsEn,
        intro: (
          <p>
            Welcome to <strong>Motqin</strong>. We respect our users&apos; privacy and work to protect
            their personal data. This page explains how information is collected, used and protected
            while you use the app.
          </p>
        ),
        notice: (
          <p>
            By using <strong>Motqin</strong> you agree to the privacy policy on this page.
          </p>
        ),
      }}
    />
  );
}
