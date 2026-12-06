import { Trash2 } from "lucide-react";
import LegalPage, { type LegalSection } from "@/components/Legal/LegalPage";
import { serverLanguage } from "@/app/lib/server-language";

export const generateMetadata = async () =>
  (await serverLanguage()) === "en"
    ? { title: "Delete account and data | Motqin", description: "How to ask to delete your account and data from Motqin, and what gets deleted." }
    : {
        title: "حذف الحساب والبيانات | متقن", // i18n-ok
        description: "كيفية طلب حذف حسابك وبياناتك من تطبيق متقن، وما الذي يتم حذفه.", // i18n-ok
      };

const SUPPORT_EMAIL = "shoiep001@gmail.com";

// i18n-file-ok: the Arabic page; its English twin is sectionsEn below.
const sections: LegalSection[] = [
  {
    id: "how",
    title: "1. كيف تطلب حذف بياناتك",
    content: (
      <>
        <p>
          أرسل بريدًا إلكترونيًا من العنوان المرتبط بحسابك — أو اذكر رقم الهاتف
          المسجّل به — إلى:
        </p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}?subject=طلب حذف الحساب والبيانات`}>
            {SUPPORT_EMAIL}
          </a>
        </p>

        <p className="mt-4">واكتب في الرسالة:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>الاسم المسجّل في التطبيق.</li>
          <li>رقم الهاتف أو البريد الإلكتروني المستخدم لتسجيل الدخول.</li>
          <li>
            أن طلبك هو <strong>حذف الحساب وجميع البيانات</strong>.
          </li>
        </ul>

        <p className="mt-4">
          نتحقق من ملكية الحساب قبل تنفيذ الطلب، حمايةً لحسابك من أي طلب حذف
          غير مصرّح به.
        </p>
      </>
    ),
  },
  {
    id: "deleted",
    title: "2. ما الذي يتم حذفه",
    content: (
      <>
        <p>عند تنفيذ الطلب تُحذف البيانات المرتبطة بحسابك، وتشمل:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>بيانات الحساب: الاسم، رقم الهاتف، البريد الإلكتروني، والصورة الشخصية.</li>
          <li>ارتباط الحساب بتسجيل الدخول عبر Google أو Facebook.</li>
          <li>الخطط الدراسية والمهام وجلسات التركيز.</li>
          <li>الأهداف وتفضيلات المخطط وجدول الدروس والأوقات المشغولة.</li>
          <li>نتائج الاختبارات وبيانات التقدم الدراسي.</li>
          <li>التعليقات والتفاعلات التي أضفتها على الاقتباس اليومي.</li>
        </ul>
      </>
    ),
  },
  {
    id: "kept",
    title: "3. ما قد نحتفظ به",
    content: (
      <>
        <p>
          قد نحتفظ بالحد الأدنى من البيانات بعد الحذف في الحالات التي يفرضها
          القانون أو تقتضيها سلامة الخدمة، مثل:
        </p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>سجلات تقنية لا تحتوي على بيانات تعرّف بك شخصيًا.</li>
          <li>ما يلزم الاحتفاظ به للامتثال لالتزام قانوني.</li>
        </ul>

        <p className="mt-4">
          هذه البيانات لا تُستخدم لإعادة بناء حسابك أو التعرّف عليك.
        </p>
      </>
    ),
  },
  {
    id: "timeline",
    title: "4. المدة الزمنية",
    content: (
      <p>
        نبدأ تنفيذ الطلب بعد التحقق من هويتك، ونرسل لك رسالة تأكيد فور اكتمال
        الحذف. إذا لم تصلك أي استجابة، يمكنك إعادة إرسال الطلب على البريد نفسه.
      </p>
    ),
  },
  {
    id: "irreversible",
    title: "5. الحذف نهائي",
    content: (
      <p>
        حذف الحساب إجراء <strong>لا يمكن التراجع عنه</strong>؛ لا يمكن استرجاع
        خططك الدراسية أو نتائجك أو تقدّمك بعد تنفيذه. إن كنت ترغب في التوقف عن
        استخدام التطبيق مؤقتًا فقط، يكفي تسجيل الخروج دون حذف الحساب.
      </p>
    ),
  },
  {
    id: "contact",
    title: "6. التواصل معنا",
    content: (
      <>
        <p>لأي استفسار عن حذف البيانات أو عن خصوصيتك بشكل عام:</p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>

        <p className="mt-4">
          يمكنك أيضًا الاطلاع على <a href="/privacy">سياسة الخصوصية</a> لمعرفة
          البيانات التي نجمعها وكيفية استخدامها.
        </p>
      </>
    ),
  },
];

const sectionsEn: LegalSection[] = [
  {
    id: "how",
    title: "1. How to ask for your data to be deleted",
    content: (
      <>
        <p>
          Send an email from the address linked to your account — or mention the phone number you
          signed up with — to:
        </p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete my account and data`}>{SUPPORT_EMAIL}</a>
        </p>

        <p className="mt-4">And write in the message:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>The name on your account.</li>
          <li>The phone number or email you sign in with.</li>
          <li>
            That your request is to <strong>delete the account and all its data</strong>.
          </li>
        </ul>

        <p className="mt-4">
          We check that the account is yours before acting on the request, to protect it from any
          unauthorized deletion request.
        </p>
      </>
    ),
  },
  {
    id: "deleted",
    title: "2. What gets deleted",
    content: (
      <>
        <p>When the request is carried out, the data linked to your account is deleted, including:</p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Account details: name, phone number, email and profile picture.</li>
          <li>The link between the account and Google or Facebook sign-in.</li>
          <li>Study plans, tasks and focus sessions.</li>
          <li>Goals, planner preferences, class schedule and busy times.</li>
          <li>Quiz results and study progress data.</li>
          <li>Comments and reactions you added on the daily quote.</li>
        </ul>
      </>
    ),
  },
  {
    id: "kept",
    title: "3. What we may keep",
    content: (
      <>
        <p>
          We may keep the minimum data after deletion where the law requires it or the safety of the
          service needs it, such as:
        </p>

        <ul className="list-disc ps-6 mt-3 space-y-2">
          <li>Technical logs that hold no data identifying you personally.</li>
          <li>What must be kept to meet a legal obligation.</li>
        </ul>

        <p className="mt-4">This data is not used to rebuild your account or identify you.</p>
      </>
    ),
  },
  {
    id: "timeline",
    title: "4. Timing",
    content: (
      <p>
        We start on the request after verifying your identity, and send you a confirmation as soon as
        the deletion is complete. If you get no reply, you can send the request again to the same
        address.
      </p>
    ),
  },
  {
    id: "irreversible",
    title: "5. Deletion is final",
    content: (
      <p>
        Deleting the account <strong>can&apos;t be undone</strong>; your study plans, results and
        progress can&apos;t be brought back afterwards. If you only want to stop using the app for a
        while, signing out without deleting the account is enough.
      </p>
    ),
  },
  {
    id: "contact",
    title: "6. Contact us",
    content: (
      <>
        <p>For any question about deleting data or your privacy in general:</p>

        <p className="mt-4 font-semibold">
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </p>

        <p className="mt-4">
          You can also read the <a href="/privacy">privacy policy</a> to learn what data we collect and
          how it is used.
        </p>
      </>
    ),
  },
];

export default function DataDeletionPage() {
  return (
    <LegalPage
      title="حذف الحساب والبيانات"
      icon={Trash2}
      updatedAt="6 أكتوبر 2026"
      sections={sections}
      intro={
        <p>
          لك الحق في حذف حسابك وجميع بياناتك من <strong>متقن</strong> في أي
          وقت. توضح هذه الصفحة كيفية تقديم الطلب، وما الذي يُحذف، وما قد نضطر
          للاحتفاظ به.
        </p>
      }
      notice={
        <p>
          إذا سجّلت دخولك عبر Google أو Facebook، فحذف حسابك في متقن يلغي ربط
          التطبيق ببياناتك لديهم، ولا يحذف حسابك على تلك الخدمات.
        </p>
      }
      en={{
        title: "Delete account and data",
        updatedAt: "October 6, 2026",
        sections: sectionsEn,
        intro: (
          <p>
            You have the right to delete your account and all your data from <strong>Motqin</strong> at
            any time. This page explains how to make the request, what gets deleted, and what we may
            have to keep.
          </p>
        ),
        notice: (
          <p>
            If you signed in with Google or Facebook, deleting your Motqin account removes the
            app&apos;s link to your data there; it doesn&apos;t delete your account on those services.
          </p>
        ),
      }}
    />
  );
}
