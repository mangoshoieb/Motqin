import axios from "axios";
import { errorCodeMessage } from "./error-codes";
import { tx } from "@/app/lib/i18n";

// The auth endpoints answer a bad field with
// { error: { code: "validation_error" | "invalid_inviter_code",
//            details: { PhoneNumber: ["أدخل رقم موبايل صحيح…"] } } }.
// The messages are already Arabic, so each is shown under its field. Keys
// are PascalCase: PhoneNumber, NewPhoneNumber, Name, FullName, Country,
// Region, EducationalStage, GradeLevel, InviterCode, Code.

export type AuthFieldErrors = Record<string, string>;

// Since Dec 2026 each field carries codes (field_required, field_too_long,
// invalid_phone, …), read from the error-code list in the toggle's language.
// Older servers sent Arabic text, shown as it is.
const OLD_CODES: Record<string, string> = { required: "field_required" };
export const fieldMessage = (message: string) => {
  const code = message.trim();
  if (!/^[a-z]+(_[a-z]+)*$/.test(code)) return message;
  return (
    errorCodeMessage(OLD_CODES[code] ?? code) ??
    errorCodeMessage("field_invalid_value") ??
    tx("قيمة غير صحيحة", "This value isn't valid")
  );
};

const FIELD_CODES = ["validation_error", "invalid_inviter_code"];

export function authFieldErrors(error: unknown): AuthFieldErrors | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return null;
  const body = (error.response.data ?? {}) as {
    code?: string;
    details?: Record<string, unknown>;
    error?: { code?: string; details?: Record<string, unknown> } | string;
  };
  const coded = typeof body.error === "object" && body.error ? body.error : body;
  if (!coded.code || !FIELD_CODES.includes(coded.code) || !coded.details) return null;

  const out: AuthFieldErrors = {};
  for (const [key, value] of Object.entries(coded.details)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === "string" && message.trim()) {
      // "$.region" (a wrong JSON type) → "Region".
      const name = key.replace(/^\$\./, "");
      out[name.charAt(0).toUpperCase() + name.slice(1)] = fieldMessage(message);
    }
  }
  return Object.keys(out).length ? out : null;
}
