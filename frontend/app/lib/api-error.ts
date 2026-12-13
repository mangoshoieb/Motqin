import axios, { AxiosError } from "axios";
import { toast } from "sonner";
import { errorCodeMessage, generalMessageFor } from "./error-codes";
import { assistantPermissionName } from "./assistant-permissions";
import { tx } from "./i18n";

// Every failure is { success: false, data: null, error: { code, message,
// details? } } with the HTTP status (Response Contract guide, Dec 2026).
// What the user reads comes from the code lists, in the toggle's language;
// error.message is English text for developers and is never shown. A flat
// { code } body (older servers) is read the same way.
type BackendErrorBody =
  | {
      code?: string;
      details?: Record<string, unknown>;
      error?: string | { code?: string; message?: string; details?: Record<string, unknown> } | null;
    }
  | string;

const codedOf = (data: BackendErrorBody | undefined) => {
  if (!data || typeof data !== "object") return undefined;
  return typeof data.error === "object" && data.error ? data.error : data;
};

export function getWaitMessage(error: unknown): string | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return null;
  const coded = codedOf(error.response.data);
  if (coded?.code !== "rate_limited" && coded?.code !== "cooldown") return null;
  const retry = coded.details?.retryAfter;
  if (typeof retry !== "number" && typeof retry !== "string") return null;

  // Accept seconds, .NET TimeSpan strings, and absolute retry times.
  const span = String(retry).match(/^(?:(\d+)\.)?(\d+):(\d{2}):(\d{2}(?:\.\d+)?)$/);
  let seconds = Number(retry);
  if (span) {
    seconds = Number(span[1] ?? 0) * 86400 + Number(span[2]) * 3600 + Number(span[3]) * 60 + Number(span[4]);
  } else if (typeof retry === "string" && retry.includes("T")) {
    seconds = (Date.parse(retry) - Date.now()) / 1000;
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const minutes = Math.ceil(seconds / 60);
  if (minutes === 1) return tx("حاول مرة أخرى بعد دقيقة", "Try again in 1 minute");
  return tx(`حاول مرة أخرى بعد ${minutes} دقيقة`, `Try again in ${minutes} minutes`);
}

/** The message to show for any API error, in the interface language. */
export function getApiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return tx("حدث خطأ غير متوقع", "Something unexpected went wrong");
  }

  const axiosError = error as AxiosError<BackendErrorBody>;

  if (!axiosError.response) {
    return axiosError.code === "ECONNABORTED"
      ? tx("انتهت مهلة الاتصال بالخادم", "The server took too long to answer")
      : tx("تعذر الاتصال بالخادم، تحقق من اتصالك بالإنترنت", "Couldn't reach the server, check your connection");
  }

  const { status, data } = axiosError.response;
  const coded = codedOf(data);
  const wait = getWaitMessage(error);
  if (wait) return wait;
  if (coded?.code === "request_in_progress") {
    return tx("الطلب قيد التنفيذ. انتظر قليلًا ثم حاول مجددًا.", "Your request is still processing. Try again shortly.");
  }

  const catalogued = errorCodeMessage(coded?.code);
  if (catalogued) {
    const permission = coded?.details?.permission;
    if (coded?.code === "assistant_permission_missing" && typeof permission === "string") {
      return `${tx("ليس لديك صلاحية لهذا الإجراء", "You don't have permission for this")}: ${assistantPermissionName(permission)}`;
    }
    return catalogued;
  }

  return (
    generalMessageFor(status) ??
    tx(`حدث خطأ غير متوقع (${status})`, `Something unexpected went wrong (${status})`)
  );
}

// { success: false, data: null, error: { code, message, details } }.
export interface CodedApiError<TDetails = Record<string, unknown>> {
  code: string;
  message: string;
  details?: TDetails;
}

export function getCodedApiError<TDetails = Record<string, unknown>>(
  error: unknown,
): CodedApiError<TDetails> | null {
  if (!axios.isAxiosError(error)) return null;
  const coded = codedOf(error.response?.data as BackendErrorBody | undefined) as
    | CodedApiError<TDetails>
    | undefined;
  return coded && typeof coded === "object" && typeof coded.code === "string" ? coded : null;
}

export function getApiErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

// 403s that mean "this needs an account / a plan", not a real error. The
// axios interceptor opens the signup/subscribe popup for these, so callers
// should not also toast them.
// "subscription_required" is our name for the paid-feature case; the server
// uses quota_exhausted / not_in_plan (PLAN_LIMIT_CODES) for plans.
export const AUTH_GATE_CODES = [
  "registration_required",
  "guest_limit_reached",
  "subscription_required",
] as const;

export type AuthGateCode = (typeof AUTH_GATE_CODES)[number];

export interface AuthGateErrorBody {
  code: AuthGateCode;
  message?: string;
  feature?: string;
  remaining?: number;
  resetsAt?: string | null;
}

export function getAuthGateError(error: unknown): AuthGateErrorBody | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return null;

  // { error: { code, details: { feature, remaining, resetsAt } } } now; a
  // flat { code, feature, remaining } before Dec 2026.
  const body = error.response.data as
    | (Partial<AuthGateErrorBody> & { details?: Record<string, unknown> })
    | undefined;
  const coded = codedOf(body as BackendErrorBody) as
    | (Partial<AuthGateErrorBody> & { details?: Record<string, unknown> })
    | undefined;
  if (!coded || !AUTH_GATE_CODES.includes(coded.code as AuthGateCode)) return null;
  const details = coded.details ?? {};
  return {
    code: coded.code as AuthGateCode,
    message: errorCodeMessage(coded.code),
    feature: typeof details.feature === "string" ? details.feature : coded.feature,
    remaining: typeof details.remaining === "number" ? details.remaining : coded.remaining,
    resetsAt: typeof details.resetsAt === "string" ? details.resetsAt : null,
  };
}

export function isAuthGateError(error: unknown): boolean {
  return getAuthGateError(error) !== null || getPlanLimitError(error) !== null;
}

// 403 quota_exhausted / not_in_plan: the plan, not a bug. The axios
// interceptor offers the plans for these (except where a screen explains it
// inline), so callers shouldn't also toast them.
export const PLAN_LIMIT_CODES = ["quota_exhausted", "not_in_plan"] as const;

export interface PlanLimitError {
  code: (typeof PLAN_LIMIT_CODES)[number];
  message?: string;
  feature?: string;
  resetsAt?: string | null;
}

export function getPlanLimitError(error: unknown): PlanLimitError | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return null;
  const coded = codedOf(error.response.data as BackendErrorBody);
  if (!coded || !PLAN_LIMIT_CODES.includes(coded.code as PlanLimitError["code"])) return null;
  const details = coded.details ?? {};
  return {
    code: coded.code as PlanLimitError["code"],
    message: errorCodeMessage(coded.code),
    feature: typeof details.feature === "string" ? details.feature : undefined,
    resetsAt: typeof details.resetsAt === "string" ? details.resetsAt : null,
  };
}

/**
 * Reports a failed API action: the toast carries our label plus the code's
 * text, and the console keeps the full response.
 */
export function toastApiError(label: string, error: unknown): void {
  // The signup/subscribe popup is already explaining this one.
  if (isAuthGateError(error)) return;

  const status = getApiErrorStatus(error);
  const message = getApiErrorMessage(error);

  console.error(label, {
    status,
    message,
    response: axios.isAxiosError(error) ? error.response?.data : error,
    url: axios.isAxiosError(error) ? error.config?.url : undefined,
  });

  toast.error(label, { description: message });
}
