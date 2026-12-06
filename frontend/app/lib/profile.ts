import axios from "axios";
import { tx } from "@/app/lib/i18n";
import { errorCodeMessage } from "./error-codes";

// Profile display rules from the profile guide.

// Phone and guest accounts get a placeholder address the user never typed.
export const isPlaceholderEmail = (email?: string | null) =>
  !email || email.toLowerCase().endsWith("@motqin.internal");

// Country comes back as 1 or "Egypt"; the governorate only applies there.
export const isEgypt = (country?: string | number | null) =>
  country === 1 || country === "1" || (typeof country === "string" && country.toLowerCase() === "egypt");

export const DESCRIPTION_MAX = 500;
export const NAME_MAX = 100;

export type ProfileField = "fullName" | "region" | "description" | "educationalStage" | "gradeLevel";
export type ProfileErrors = Partial<Record<ProfileField | "general", string>>;

const invalid = () => errorCodeMessage("validation_error") ?? tx("بعض البيانات المدخلة غير صحيحة", "Some of the details you entered aren't valid");

const FIELD_KEYS: Record<string, ProfileField> = {
  fullname: "fullName",
  region: "region",
  description: "description",
  educationalstage: "educationalStage",
  gradelevel: "gradeLevel",
};

// Since Dec 2026 each field carries codes (field_required, field_too_long, …);
// older servers sent English text.
const messageFor = (field: ProfileField, raw: string) => {
  const code = raw.trim();
  if (field === "fullName" && (code === "field_too_long" || /exceed/i.test(raw)))
    return tx(`الاسم أطول من ${NAME_MAX} حرف`, `The name is longer than ${NAME_MAX} characters`);
  if (field === "fullName" && (code === "field_required" || !/^[a-z_]+$/.test(code)))
    return tx("الاسم مطلوب", "The name is required");
  if (field === "description" && (code === "field_too_long" || !/^[a-z_]+$/.test(code)))
    return tx(`الوصف أطول من ${DESCRIPTION_MAX} حرف`, `The description is longer than ${DESCRIPTION_MAX} characters`);
  return (/^[a-z]+(_[a-z]+)*$/.test(code) ? errorCodeMessage(code) : undefined) ?? invalid();
};

// 400 validation_error from PUT /users/me: one `details` key per field
// ("FullName": ["Name cannot be empty."]). A wrong JSON type comes back
// under "dto" / "$.region" instead. Accepts the coded envelope
// ({ error: { details } }), a bare { details } and ASP.NET's { errors }.
export function profileErrors(error: unknown): ProfileErrors {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) {
    return { general: tx("تعذر حفظ التغييرات، حاول مرة أخرى.", "Couldn't save your changes, please try again.") };
  }
  const body = (error.response.data ?? {}) as {
    error?: { details?: Record<string, unknown> };
    details?: Record<string, unknown>;
    errors?: Record<string, unknown>;
  };
  const details = body.error?.details ?? body.details ?? body.errors ?? {};
  const out: ProfileErrors = {};
  for (const [key, value] of Object.entries(details)) {
    const field = FIELD_KEYS[key.replace(/^\$\./, "").toLowerCase()];
    const raw = Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "");
    if (field) out[field] ??= messageFor(field, raw);
    else out.general = invalid();
  }
  if (!Object.keys(out).length) out.general = invalid();
  return out;
}
