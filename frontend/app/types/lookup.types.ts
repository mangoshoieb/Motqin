import { isEnglish } from "@/app/lib/i18n";

// GET /lookups/* — the reference lists the backend keeps for the enums it
// stores. Every one of them is sent back as `value` (the integer the API
// expects) alongside `key` (the enum name it holds in the database) and the
// two display names.

export interface LookupItem {
  value: number;
  key: string;
  nameAr: string;
  nameEn: string;
}

// GET /lookups/error-codes — the text to show for every error.code the API
// sends: message in Arabic, messageEn in English.
export interface ErrorCodeItem {
  code: string;
  status: number;
  group: string;
  message: string;
  messageEn?: string;
}

// GET /lookups/success-codes — the confirmation to show when a success reply
// carries a code (a save, a delete).
export interface SuccessCodeItem {
  code: string;
  group: string;
  message: string;
  messageEn?: string;
}

export interface CountryLookupItem extends LookupItem {
  // ISO code, countries only.
  code?: string | null;
  // Phone country code without the "+" (20 for Egypt), for the phone picker.
  dialCode?: number | null;
  // A mobile as it's typed in that country ("01001234567", "50012345"), for
  // the number field's placeholder.
  phoneExample?: string | null;
}

/**
 * Finds the item a stored value refers to. The API takes integers, but what
 * comes back on the user (GET /users/me) is the enum *name* — "Egypt",
 * "Cairo" — so both spellings have to resolve to the same row.
 */
export function findLookupItem<T extends LookupItem>(
  items: T[] | undefined,
  stored: number | string | null | undefined,
): T | undefined {
  if (!items?.length || stored === null || stored === undefined || stored === "") return undefined;

  const asNumber = Number(stored);
  if (Number.isFinite(asNumber) && asNumber > 0) {
    const byValue = items.find((item) => item.value === asNumber);
    if (byValue) return byValue;
  }

  const text = String(stored).trim().toLowerCase();
  return items.find(
    (item) =>
      item.key?.toLowerCase() === text ||
      item.nameEn?.toLowerCase() === text ||
      item.nameAr?.trim() === String(stored).trim(),
  );
}

/** A lookup item's name in the interface language (falling back to the other). */
export const lookupName = (item: { nameAr?: string | null; nameEn?: string | null } | null | undefined): string =>
  item ? (isEnglish() ? item.nameEn || item.nameAr : item.nameAr || item.nameEn) || "" : "";
