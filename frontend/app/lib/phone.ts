import { tx } from "@/app/lib/i18n";
const toLatinDigits = (input: string) =>
  input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)) // i18n-ok: Arabic digits
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)); // i18n-ok

// An Egyptian mobile in its local form (01XXXXXXXXX), from 01…, +20…, 0020…,
// spaces and Arabic digits; null for anything else.
export function normalizeEgyptianPhone(input: string): string | null {
  let phone = toLatinDigits(input).replace(/[\s\-()]/g, "");

  if (phone.startsWith("+20")) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith("0020")) phone = `0${phone.slice(4)}`;
  else if (phone.startsWith("20") && phone.length === 12) phone = `0${phone.slice(2)}`;
  phone = phone.replace(/^00(?=1)/, "0");

  return /^01[0125]\d{8}$/.test(phone) ? phone : null;
}

export const EGYPT_DIAL_CODE = 20;

export const phoneRequiredMessage = () => tx("أدخل رقم الهاتف", "Enter your phone number");

// The phone fields' value: the picked country's dial code and the number.
export interface PhoneValue {
  dialCode: number;
  number: string;
  // The picked country, since several share a code (+1).
  countryValue?: number;
}

export const EMPTY_PHONE: PhoneValue = { dialCode: EGYPT_DIAL_CODE, number: "" };

// What the number box accepts: digits (Arabic ones become Latin) and one
// "+" at the start — a number typed with its own country code.
export function cleanPhoneInput(input: string): string {
  const kept = toLatinDigits(input).replace(/[^\d+]/g, "");
  return kept.startsWith("+") ? `+${kept.slice(1).replace(/\+/g, "")}` : kept.replace(/\+/g, "");
}

// What the API gets: "+" + the picked code + the number exactly as typed.
// The server reads a leading 0, the code typed again (20…), a typed +… or
// 00…, and answers a bad number with its own message (details.PhoneNumber,
// naming the country). Send the same string to the request and verify calls.
// Null when nothing was typed.
export function phoneForApi(value: PhoneValue): string | null {
  const typed = cleanPhoneInput(value.number);
  return /\d/.test(typed) ? `+${value.dialCode}${typed}` : null;
}

// A best-effort +E.164 form of a picked code and typed number, only for
// showing or comparing numbers (the API gets phoneForApi).
export function canonicalPhone(value: PhoneValue): string {
  const typed = cleanPhoneInput(value.number);
  if (typed.startsWith("+")) return typed;
  if (typed.startsWith("00")) return `+${typed.slice(2)}`;
  let national = typed.replace(/^0+/, "");
  // The code typed again: +20 then 201001234567.
  const code = String(value.dialCode);
  if (national.startsWith(code) && national.length > 10) national = national.slice(code.length).replace(/^0+/, "");
  return `+${code}${national}`;
}

interface DialCountry {
  value: number;
  dialCode?: number | null;
}

// The country a number belongs to: the code typed with it (+966… / 00966…)
// when there is one, otherwise the picked country.
export function phoneCountry<T extends DialCountry>(value: PhoneValue, countries: T[] | undefined): T | undefined {
  const list = (countries ?? []).filter((c) => typeof c.dialCode === "number" && c.dialCode > 0);
  const typed = cleanPhoneInput(value.number);
  const ownCode = typed.startsWith("+") ? typed.slice(1) : typed.startsWith("00") ? typed.slice(2) : null;
  if (ownCode) {
    // Longest code first: +1 vs +1268, +20 vs +2…
    const match = [...list]
      .sort((a, b) => String(b.dialCode).length - String(a.dialCode).length)
      .find((c) => ownCode.startsWith(String(c.dialCode)));
    if (match) return match;
  }
  return (
    list.find((c) => c.value === value.countryValue && c.dialCode === value.dialCode) ??
    list.find((c) => c.dialCode === value.dialCode)
  );
}

// Phones come back as +E.164 (+201094341573), but older rows and typed input
// may be 01…; this puts both in one form so two numbers can be compared.
export const storedPhoneForm = (phone: string) => {
  const digits = toLatinDigits(phone).replace(/[\s\-().]/g, "");
  return normalizeEgyptianPhone(digits) ?? digits;
};

export const samePhone = (a?: string | null, b?: string | null) =>
  !!a && !!b && storedPhoneForm(a) === storedPhoneForm(b);
