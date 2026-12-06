import { ErrorCodeItem, SuccessCodeItem } from "../types/lookup.types";
import snapshot from "../data/code-catalogue.json";
import { tx } from "./i18n";

// The server's two code lists (GET /lookups/error-codes and
// /lookups/success-codes): every code with its text in Arabic (message) and
// English (messageEn). Kept at module level so plain functions —
// getApiErrorMessage, toastSuccess, the axios interceptor — read them without
// React. A copy taken on 4 Dec 2026 ships with the app so the texts are there
// from the first paint; ErrorCodesLoader replaces it with the live lists once
// per session (and keeps them in localStorage for a day). The server never
// shows error.message to users: it's English text for developers.

type Texts = { ar: string; en: string };

const STORAGE_KEY = "motqin:code-lists";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

// Codes the lists don't carry: the paid-feature gate name is our guess.
const LOCAL: Record<string, Texts> = {
  subscription_required: {
    ar: "هذه الميزة متاحة في الباقات المدفوعة",
    en: "This feature is part of the paid plans",
  },
};

const toMap = (items: { code: string; message: string; messageEn?: string }[]) =>
  new Map<string, Texts>(
    items.map((item) => [item.code, { ar: item.message, en: item.messageEn || item.message }]),
  );

let errors = toMap(snapshot.errors);
let successes = toMap(snapshot.success);
const statusOf = new Map<string, number>(snapshot.errors.map((item) => [item.code, item.status]));

const readStored = () => {
  if (typeof window === "undefined") return;
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as {
      savedAt: number;
      errors?: ErrorCodeItem[];
      success?: SuccessCodeItem[];
    } | null;
    if (!stored || Date.now() - stored.savedAt > MAX_AGE_MS) return;
    if (stored.errors?.length) errors = new Map([...errors, ...toMap(stored.errors)]);
    if (stored.success?.length) successes = new Map([...successes, ...toMap(stored.success)]);
  } catch {
    // Unreadable or blocked storage: the loader fills it from the network.
  }
};

readStored();

const store = () => {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        errors: [...errors].map(([code, t]) => ({ code, message: t.ar, messageEn: t.en })),
        success: [...successes].map(([code, t]) => ({ code, message: t.ar, messageEn: t.en })),
      }),
    );
  } catch {
    // Storage full or blocked — this session still has them in memory.
  }
};

export function setErrorCatalogue(items: ErrorCodeItem[]) {
  // The live list wins; the shipped copy fills codes it doesn't list yet.
  errors = new Map([...errors, ...toMap(items)]);
  items.forEach((item) => statusOf.set(item.code, item.status));
  if (typeof window !== "undefined") store();
}

export function setSuccessCatalogue(items: SuccessCodeItem[]) {
  successes = new Map([...successes, ...toMap(items)]);
  if (typeof window !== "undefined") store();
}

/** The error code's text in the interface language. */
export const errorCodeMessage = (code: string | undefined | null) => {
  if (!code) return undefined;
  const texts = errors.get(code) ?? LOCAL[code];
  return texts ? tx(texts) : undefined;
};

/** Both texts, for screens that pick the language themselves. */
export const errorCodeTexts = (code: string | undefined | null) =>
  code ? (errors.get(code) ?? LOCAL[code]) : undefined;

export const errorCodeStatus = (code: string | undefined | null) => (code ? statusOf.get(code) : undefined);

/** The success code's text in the interface language. */
export const successCodeMessage = (code: string | undefined | null) => {
  if (!code) return undefined;
  const texts = successes.get(code);
  return texts ? tx(texts) : undefined;
};

// An unknown code shows the general text of its status (Response Contract
// guide, General notes).
const GENERAL_BY_STATUS: Record<number, string> = {
  400: "invalid_input",
  401: "unauthorized",
  403: "forbidden",
  404: "not_found",
  409: "edited_elsewhere",
  500: "server_error",
};

export const generalMessageFor = (status: number | undefined) => {
  if (!status) return undefined;
  const code = GENERAL_BY_STATUS[status] ?? (status >= 500 ? "server_error" : status >= 400 ? "invalid_input" : undefined);
  return errorCodeMessage(code);
};
