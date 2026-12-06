import { Scale } from "lucide-react";
import LegalPage, { type LegalSection } from "@/components/Legal/LegalPage";
import { serverLanguage } from "@/app/lib/server-language";

export const generateMetadata = async () =>
  (await serverLanguage()) === "en"
    ? { title: "Terms and conditions | Motqin", description: "The terms of using Motqin, and the user's rights and duties." }
    : {
        title: "الشروط والأحكام | متقن", // i18n-ok
        description: "شروط استخدام تطبيق متقن وحقوق وواجبات المستخدم.", // i18n-ok
      };

const SUPPORT_EMAIL = "shoiep001@gmail.com";

// i18n-file-ok: the Arabic page; its English twin is sectionsEn below.
const sections: LegalSection[] = [
  {
    id: "acceptance",
    title: "1. قبول الشروط",
    content: (
      <p>
        باستخدامك لتطبيق <strong>متقن</strong> أو إنشائك حسابًا فيه، فإنك توافق
        على الشروط والأحكام الموضحة في هذه الصفحة. إذا كنت لا توافق على أي بند
        منها، يرجى التوقف عن استخدام التطبيق.
      </p>
    ),
  },
  {
    id: "service",
    title: "2. وصف الخدمة",
    content: (
      <>
        <p>متقن تطبيق لمساعدة المتعلمين على تنظيم دراستهم، ويقدّم:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>تخطيط الأسبوع الدراسي يدويًا أو بمساعدة الذكاء الاصطناعي.</li>
          <li>جلسات تركيز بمؤقّت واستراحات بينها.</li>
          <li>اختبارات ومراجعة مجدولة لقياس التقدم.</li>
          <li>متابعة الأداء والإحصاءات الدراسية.</li>
        </ul>

        <p className="mt-4">
          نعمل على تطوير التطبيق باستمرار، وقد نضيف ميزات أو نعدّلها أو نوقفها.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "3. الحساب والتسجيل",
    content: (
      <>
        <ul className="list-disc ps-6 space-y-2">
          <li>تلتزم بتقديم بيانات صحيحة عند التسجيل وتحديثها عند تغيّرها.</li>
          <li>
            أنت مسؤول عن الحفاظ على سرية وسائل الدخول إلى حسابك وعن كل نشاط
            يتم من خلاله.
          </li>
          <li>الحساب شخصي، ولا يجوز مشاركته أو بيعه أو نقله إلى شخص آخر.</li>
          <li>
            أبلغنا فورًا عند اشتباهك في أي استخدام غير مصرّح به لحسابك.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "4. الاستخدام المقبول",
    content: (
      <>
        <p>يُحظر عند استخدام التطبيق:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>محاولة اختراق التطبيق أو تعطيله أو الوصول غير المصرّح به إلى بيانات غيرك.</li>
          <li>نشر محتوى مسيء أو مخالف للقانون في التعليقات أو أي حقل نصي.</li>
          <li>استخدام أدوات آلية لجمع بيانات التطبيق أو إساءة استخدام واجهاته.</li>
          <li>انتحال شخصية مستخدم آخر أو جهة أخرى.</li>
        </ul>

        <p className="mt-4">
          يحق لنا تعليق أو إيقاف أي حساب يخالف هذه البنود.
        </p>
      </>
    ),
  },
  {
    id: "content",
    title: "5. المحتوى الذي تضيفه",
    content: (
      <>
        <p>
          تبقى ملكية ما تضيفه من مهام وملاحظات وأهداف وتعليقات ملكًا لك، وتمنحنا
          إذنًا بتخزينه ومعالجته لتشغيل الخدمة وعرضه لك داخل التطبيق.
        </p>

        <p className="mt-4">
          أنت مسؤول عن المحتوى الذي تنشره في الأماكن العامة داخل التطبيق، مثل
          التعليقات على الاقتباس اليومي.
        </p>
      </>
    ),
  },
  {
    id: "ip",
    title: "6. الملكية الفكرية",
    content: (
      <p>
        اسم متقن وشعاره وتصميمه والمحتوى التعليمي الذي نوفّره مملوكة لنا أو
        مرخّصة لنا، ولا يجوز نسخها أو إعادة نشرها أو استخدامها تجاريًا دون إذن
        كتابي مسبق.
      </p>
    ),
  },
  {
    id: "ai",
    title: "7. التخطيط بالذكاء الاصطناعي",
    content: (
      <p>
        الخطط التي يولّدها الذكاء الاصطناعي اقتراحات تعتمد على التفضيلات
        والأهداف التي تدخلها، ويمكنك تعديلها في أي وقت. لا نضمن أن تكون الخطة
        مثالية لكل حالة، ويبقى القرار النهائي في تنظيم وقتك لك.
      </p>
    ),
  },
  {
    id: "availability",
    title: "8. توفر الخدمة",
    content: (
      <p>
        نسعى لإبقاء التطبيق متاحًا دائمًا، لكن قد ينقطع مؤقتًا لأعمال الصيانة أو
        التحديث أو لأسباب خارجة عن إرادتنا. نقدّم الخدمة «كما هي» دون ضمان
        استمراريتها دون انقطاع.
      </p>
    ),
  },
  {
    id: "liability",
    title: "9. حدود المسؤولية",
    content: (
      <p>
        لا نتحمل المسؤولية عن أي أضرار غير مباشرة تنتج عن استخدام التطبيق أو
        تعذّر الوصول إليه، بما في ذلك فقدان البيانات الناتج عن ظروف خارجة عن
        سيطرتنا. ننصحك بالاحتفاظ بنسخة مما تعتبره مهمًا.
      </p>
    ),
  },
  {
    id: "termination",
    title: "10. إنهاء الاستخدام",
    content: (
      <p>
        يمكنك التوقف عن استخدام التطبيق في أي وقت، وطلب حذف حسابك وبياناتك عبر{" "}
        <a href="/data-deletion">صفحة حذف البيانات</a>. كما يحق لنا إيقاف
        الحسابات المخالفة لهذه الشروط.
      </p>
    ),
  },
  {
    id: "privacy",
    title: "11. الخصوصية",
    content: (
      <p>
        توضح <a href="/privacy">سياسة الخصوصية</a> البيانات التي نجمعها وكيفية
        استخدامها وحمايتها، وهي جزء لا يتجزأ من هذه الشروط.
      </p>
    ),
  },
  {
    id: "changes",
    title: "12. تعديل الشروط",
    content: (
      <p>
        قد نحدّث هذه الشروط من وقت لآخر، وسيُنشر أي تعديل على هذه الصفحة مع
        تاريخ آخر تحديث. استمرارك في استخدام التطبيق بعد التعديل يعني موافقتك
        على النسخة الجديدة.
      </p>
    ),
  },
  {
    id: "contact",
    title: "13. التواصل معنا",
    content: (
      <>
        <p>لأي استفسار بخصوص هذه الشروط:</p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
      </>
    ),
  },
];

const sectionsEn: LegalSection[] = [
  {
    id: "acceptance",
    title: "1. Accepting the terms",
    content: (
      <p>
        By using <strong>Motqin</strong> or creating an account in it, you agree to the terms and
        conditions on this page. If you don&apos;t agree with any of them, please stop using the app.
      </p>
    ),
  },
  {
    id: "service",
    title: "2. The service",
    content: (
      <>
        <p>Motqin is an app that helps learners organize their study, and offers:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Planning the study week by hand or with AI.</li>
          <li>Focus sessions with a timer and breaks between them.</li>
          <li>Quizzes and scheduled reviews to measure progress.</li>
          <li>Following performance and study statistics.</li>
        </ul>

        <p className="mt-4">
          We keep developing the app, and we may add, change or stop features.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "3. Account and sign-up",
    content: (
      <>
        <ul className="list-disc ps-6 space-y-2">
          <li>You agree to give correct details when signing up and to update them when they change.</li>
          <li>You are responsible for keeping your sign-in details private and for all activity through your account.</li>
          <li>The account is personal and may not be shared, sold or transferred to someone else.</li>
          <li>Tell us right away if you suspect any unauthorized use of your account.</li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "4. Acceptable use",
    content: (
      <>
        <p>When using the app, you may not:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Try to break into or disrupt the app, or reach other people&apos;s data without permission.</li>
          <li>Post offensive or unlawful content in comments or any text field.</li>
          <li>Use automated tools to collect the app&apos;s data or misuse its interfaces.</li>
          <li>Pretend to be another user or organization.</li>
        </ul>

        <p className="mt-4">We may suspend or close any account that breaks these terms.</p>
      </>
    ),
  },
  {
    id: "content",
    title: "5. Content you add",
    content: (
      <>
        <p>
          The tasks, notes, goals and comments you add stay yours, and you give us permission to store
          and process them to run the service and show them to you in the app.
        </p>

        <p className="mt-4">
          You are responsible for what you post in public places in the app, such as comments on the
          daily quote.
        </p>
      </>
    ),
  },
  {
    id: "ip",
    title: "6. Intellectual property",
    content: (
      <p>
        The Motqin name, logo, design and the learning content we provide are owned by or licensed to
        us, and may not be copied, republished or used commercially without prior written permission.
      </p>
    ),
  },
  {
    id: "ai",
    title: "7. Planning with AI",
    content: (
      <p>
        Plans generated by AI are suggestions based on the preferences and goals you enter, and you
        can edit them at any time. We don&apos;t guarantee a plan is perfect for every case, and the
        final say on organizing your time is yours.
      </p>
    ),
  },
  {
    id: "availability",
    title: "8. Service availability",
    content: (
      <p>
        We aim to keep the app always available, but it may stop for a while for maintenance, updates
        or reasons beyond our control. We provide the service &quot;as is&quot; without a guarantee
        that it runs without interruption.
      </p>
    ),
  },
  {
    id: "liability",
    title: "9. Limits of liability",
    content: (
      <p>
        We are not liable for any indirect damage from using the app or being unable to reach it,
        including data loss caused by conditions beyond our control. We advise keeping a copy of
        anything you consider important.
      </p>
    ),
  },
  {
    id: "termination",
    title: "10. Ending use",
    content: (
      <p>
        You can stop using the app at any time and ask to delete your account and data through the{" "}
        <a href="/data-deletion">data deletion page</a>. We may also close accounts that break these
        terms.
      </p>
    ),
  },
  {
    id: "privacy",
    title: "11. Privacy",
    content: (
      <p>
        The <a href="/privacy">privacy policy</a> explains the data we collect and how it is used and
        protected, and it is part of these terms.
      </p>
    ),
  },
  {
    id: "changes",
    title: "12. Changes to the terms",
    content: (
      <p>
        We may update these terms from time to time, and any change will be posted on this page with
        the date of the last update. Continuing to use the app after a change means you accept the new
        version.
      </p>
    ),
  },
  {
    id: "contact",
    title: "13. Contact us",
    content: (
      <>
        <p>For any question about these terms:</p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="الشروط والأحكام"
      icon={Scale}
      updatedAt="6 أكتوبر 2026"
      sections={sections}
      intro={
        <p>
          توضح هذه الصفحة شروط استخدام تطبيق <strong>متقن</strong> وحقوق
          وواجبات كل من المستخدم والتطبيق. يرجى قراءتها قبل استخدام الخدمة.
        </p>
      }
      notice={
        <p>
          باستخدامك لتطبيق <strong>متقن</strong> فإنك تقر بأنك قرأت هذه الشروط
          ووافقت عليها.
        </p>
      }
      en={{
        title: "Terms and conditions",
        updatedAt: "October 6, 2026",
        sections: sectionsEn,
        intro: (
          <p>
            This page sets out the terms of using <strong>Motqin</strong> and the rights and duties of
            both the user and the app. Please read it before using the service.
          </p>
        ),
        notice: (
          <p>
            By using <strong>Motqin</strong> you confirm that you have read and accepted these terms.
          </p>
        ),
      }}
    />
  );
}
