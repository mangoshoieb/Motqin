"use client";

import { useEffect, useState } from "react";
import { User } from "lucide-react";
import CustomButton from "@/components/CustomButton";
import CustomInput from "@/components/CustomInput";
import RegionSelect from "@/components/RegionSelect";
import CountrySelect from "@/components/auth/CountrySelect";
import InviterCodeField from "@/components/auth/InviterCodeField";
import { EDUCATIONAL_STAGE_OPTIONS, GRADUATE_STAGE } from "@/app/constants/user.constants";
import { AccountType, getAccountType } from "@/app/lib/account-type";
import { AuthFieldErrors } from "@/app/lib/auth-field-errors";
import { SignupProfileFields } from "@/app/types/auth.types";
import { cn } from "@/app/lib/utils";
import { useI18n } from "@/app/hooks/useI18n";
import { tx } from "@/app/lib/i18n";

const EGYPT = 1;
const SECONDARY_STAGE = 3;
const UNIVERSITY_STAGE = 4;

// How many grades each stage has (the backend's rule).
const GRADES_IN_STAGE: Record<number, number> = { 1: 6, 2: 3, 3: 3, 4: 6, 5: 0 };
const ORDINALS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس"]; // i18n-ok
const gradeLabel = (stage: number, grade: number) =>
  tx(
    `${stage === UNIVERSITY_STAGE ? "الفرقة" : "الصف"} ${ORDINALS[grade - 1]}`, // i18n-ok
    `${stage === UNIVERSITY_STAGE ? "Year" : "Grade"} ${grade}`,
  );

// Shown above the form for the accounts the teacher and parent sign-up
// pages make.
const ACCOUNT_NOTE: Partial<Record<AccountType, string>> = {
  get Teacher() { return tx("تنشئ حساب معلم", "You're creating a teacher account"); },
  get Mentor() { return tx("تنشئ حساب ولي أمر أو مشرف", "You're creating a parent or mentor account"); },
};

// Whether a Google sign-up will go on to the phone step after this form:
// a Secondary student, a teacher or a parent.
export const needsPhoneAfterProfile = (accountType: AccountType, stage: number | null) =>
  accountType !== "Student" || stage === SECONDARY_STAGE;

export interface SignupDetailsResult {
  name: string;
  fields: SignupProfileFields;
}

interface SignupDetailsFormProps {
  initialName?: string;
  // Values typed earlier (Google: back from the phone step with an error).
  initial?: SignupDetailsResult | null;
  submitLabel: string;
  submitting?: boolean;
  // Field messages from the server, keyed as it sends them (Name, Country…).
  serverErrors?: AuthFieldErrors | null;
  // "never" when the sign-up page already asked for it (phone sign-up from
  // /sign-up). Shown anyway when the server refuses the code.
  inviterCodeField?: "always" | "never";
  // Phone sign-up: the country of the number's code, shown and not editable.
  lockedCountry?: number | null;
  // Under the button, when a phone step follows (Google).
  phoneStepHint?: boolean;
  onSubmit: (result: SignupDetailsResult) => void;
}

const Choice = ({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={cn(
      "rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition-colors",
      selected
        ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-300"
        : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-blue-500/60",
      className,
    )}
  >
    {children}
  </button>
);

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="text-sm text-red-500 dark:text-red-400">{message}</p> : null;

/**
 * «بياناتك» — what a new account is made with, on phone sign-up
 * (/complete-profile) and Google sign-up (/google-phone). The account type
 * isn't asked here: it comes from the page the user signed up on (/sign-up,
 * /sign-up/teacher, /sign-up/parent — sessionStorage accountType). Stage and
 * grade are cards, the way Nagwa asks; teachers and parents skip them.
 */
export default function SignupDetailsForm({
  initialName = "",
  initial,
  submitLabel,
  submitting,
  serverErrors,
  inviterCodeField = "always",
  lockedCountry,
  phoneStepHint,
  onSubmit,
}: SignupDetailsFormProps) {
  const { t } = useI18n();
  const [accountType, setType] = useState<AccountType>(initial?.fields.accountType ?? "Student");
  const [name, setName] = useState(initial?.name ?? initialName);
  // No default: the user picks (unless the phone's code locks it).
  const [pickedCountry, setCountry] = useState<number | null>(initial?.fields.country ?? null);
  const country = lockedCountry ?? pickedCountry;
  const [region, setRegion] = useState<number | null>(initial?.fields.region ?? null);
  // Picking Egypt opens the governorate list straight away.
  const [regionOpen, setRegionOpen] = useState(false);
  const [stage, setStage] = useState<number | null>(initial?.fields.educationalStage ?? null);
  const [grade, setGrade] = useState<number | null>(initial?.fields.gradeLevel ?? null);
  const [errors, setErrors] = useState<AuthFieldErrors>({});

  // The type the sign-up page kept (sessionStorage, browser only).
  useEffect(() => {
    if (initial?.fields.accountType) return;
    const timeout = setTimeout(() => setType(getAccountType()), 0);
    return () => clearTimeout(timeout);
  }, [initial]);

  // A new answer from the server replaces what's shown.
  const [shownServerErrors, setShownServerErrors] = useState(serverErrors);
  if (serverErrors !== shownServerErrors) {
    setShownServerErrors(serverErrors);
    if (serverErrors) setErrors(serverErrors);
  }

  const clear = (...keys: string[]) =>
    setErrors((prev) => {
      const next = { ...prev };
      keys.forEach((key) => delete next[key]);
      return next;
    });

  const isStudent = accountType === "Student";
  const inEgypt = country === EGYPT;
  const gradeCount = stage ? GRADES_IN_STAGE[stage] ?? 0 : 0;
  const nameError = errors.Name ?? errors.FullName;
  const phoneFollows = needsPhoneAfterProfile(accountType, stage);
  const showInviter = inviterCodeField === "always" || !!errors.InviterCode;

  // Messages for keys this form has no field for.
  const known = ["Name", "FullName", "Country", "Region", "EducationalStage", "GradeLevel", "InviterCode", "AccountType"];
  const otherErrors = Object.entries(errors)
    .filter(([key]) => !known.includes(key))
    .map(([, message]) => message);

  const submit = () => {
    const trimmed = name.trim();
    const next: AuthFieldErrors = {};
    if (trimmed.length < 3) next.Name = trimmed ? t("الاسم يجب أن يحتوي على 3 أحرف على الأقل", "The name must be at least 3 characters") : t("الاسم مطلوب", "The name is required");
    else if (trimmed.length > 100) next.Name = t("الاسم أطول من 100 حرف", "The name is longer than 100 characters");
    if (!country) next.Country = t("اختر الدولة", "Choose the country");
    if (inEgypt && !region) next.Region = t("اختر المحافظة", "Choose the governorate");
    if (isStudent && !stage) next.EducationalStage = t("اختر المرحلة الدراسية", "Choose the study stage");
    if (isStudent && stage && gradeCount > 0 && !grade) next.GradeLevel = t("اختر الصف الدراسي", "Choose the grade");
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    const fields: SignupProfileFields = { country: country!, accountType };
    if (inEgypt && region) fields.region = region;
    if (isStudent && stage) {
      fields.educationalStage = stage;
      if (stage !== GRADUATE_STAGE && grade) fields.gradeLevel = grade;
    }
    onSubmit({ name: trimmed, fields });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-6"
    >
      {ACCOUNT_NOTE[accountType] && (
        <p className="-mb-2 w-fit rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
          {ACCOUNT_NOTE[accountType]}
        </p>
      )}
      {errors.AccountType && <FieldError message={errors.AccountType} />}

      {/* Name and place */}
      <CustomInput
        label={t("الاسم", "Name")}
        placeholder={t("مثال: محمد أحمد", "e.g. Mohamed Ahmed")}
        icon={<User size={18} />}
        value={name}
        maxLength={100}
        autoComplete="name"
        error={nameError}
        onChange={(event) => {
          setName(event.target.value);
          clear("Name", "FullName");
        }}
      />

      {/* Phone sign-up: the country comes from the number's code and isn't
          shown; only Egypt's governorate is asked. */}
      {lockedCountry && errors.Country && (
        <p className="text-sm text-red-500 dark:text-red-400">{errors.Country}</p>
      )}
      <div
        className={cn(
          "grid gap-4",
          inEgypt && !lockedCountry && "sm:grid-cols-2",
          // Nothing to show (number from outside Egypt): no empty gap.
          lockedCountry && !inEgypt && "hidden",
        )}
      >
        {!lockedCountry && (
          <CountrySelect
            value={country}
            onChange={(next) => {
              setCountry(next);
              if (next !== EGYPT) setRegion(null);
              setRegionOpen(next === EGYPT && region === null);
              clear("Country", "Region");
            }}
            error={errors.Country}
          />
        )}
        {inEgypt && (
          <RegionSelect
            value={region}
            open={regionOpen}
            onOpenChange={setRegionOpen}
            onChange={(next) => {
              setRegion(next);
              clear("Region");
            }}
            error={errors.Region}
          />
        )}
      </div>

      {/* Stage and grade (students only) */}
      {isStudent && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-gray-600 dark:text-zinc-400">{t("المرحلة الدراسية", "Study stage")}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {EDUCATIONAL_STAGE_OPTIONS.map((option) => (
              <Choice
                key={option.value}
                selected={stage === option.value}
                onClick={() => {
                  setStage(option.value);
                  // Keep the grade only if the new stage has it.
                  setGrade((g) => (g && g <= (GRADES_IN_STAGE[option.value] ?? 0) ? g : null));
                  clear("EducationalStage", "GradeLevel");
                }}
              >
                {option.label}
              </Choice>
            ))}
          </div>
          <FieldError message={errors.EducationalStage} />
        </fieldset>
      )}

      {isStudent && stage && gradeCount > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-gray-600 dark:text-zinc-400">
            {stage === UNIVERSITY_STAGE ? t("الفرقة", "Year") : t("الصف الدراسي", "Grade")}
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: gradeCount }, (_, i) => i + 1).map((value) => (
              <Choice
                key={value}
                selected={grade === value}
                onClick={() => {
                  setGrade(value);
                  clear("GradeLevel");
                }}
              >
                {gradeLabel(stage, value)}
              </Choice>
            ))}
          </div>
          <FieldError message={errors.GradeLevel} />
        </fieldset>
      )}

      {showInviter && (
        <InviterCodeField error={errors.InviterCode} onChange={() => clear("InviterCode")} />
      )}

      {otherErrors.map((message) => (
        <FieldError key={message} message={message} />
      ))}

      <div className="flex flex-col gap-2">
        <CustomButton title={submitLabel} type="submit" disabled={submitting} className="w-full font-semibold" />
        {phoneStepHint && phoneFollows && (
          <p className="text-center text-xs text-gray-500 dark:text-zinc-400">
            {t("بعدها نطلب رقم هاتفك ونرسل إليه رمز تحقق في رسالة نصية.", "Next we ask for your phone number and text it a verification code.")}
          </p>
        )}
      </div>
    </form>
  );
}
