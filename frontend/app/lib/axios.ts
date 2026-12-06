import axios, { AxiosResponse } from "axios";
import { toast } from "sonner";
import { API_ROUTES } from "@/app/constants/planner.constants";
import { authStorage } from "./auth-storage";
import { apiData } from "./api-envelope";
import { getApiErrorMessage, getApiErrorStatus, getAuthGateError, getPlanLimitError } from "./api-error";
import { useAuthGate } from "./auth-gate.store";
import { useGuestStore } from "./guest.store";
import { tx } from "./i18n";
import { noteSuccessCode } from "./success-toast";

// Catch-all toast for every failed API call — 400/401/403/500/network/etc.
// Shows whatever message the backend sent back (or a generic Arabic
// fallback per status code) so we can see real backend messages during
// development. Tune per-endpoint later by handling specific errors in a
// mutation's onError before it reaches here, or by checking status/message
// here and special-casing it.
const showApiErrorToast = (error: unknown) => {
  if (typeof window === "undefined" || axios.isCancel(error)) return;

  const status = getApiErrorStatus(error);
  const message = getApiErrorMessage(error);

  // toast.error(message, {
  //   description: status ? `Status: ${status}` : undefined, className: "!bg-red-200/80  !max-w-[500px]",
  // });
  console.log(error)
};

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

const axiosInstance = axios.create({
  baseURL: baseUrl,
  headers: {
    "Content-Type": "application/json",
  },
});

// Signing up from a guest session upgrades that same account (same userId,
// trial work intact) — but only if the guest token is still valid when it
// reaches the backend. These endpoints allow anonymous calls, so an expired
// token is silently ignored and a second, empty account gets created
// instead. Guest tokens only live a few minutes, so refresh first.
const GUEST_UPGRADE_ROUTES: string[] = [
  API_ROUTES.AUTH.GOOGLE,
  API_ROUTES.AUTH.GOOGLE_PHONE_VERIFY,
  API_ROUTES.AUTH.COMPLETE_PROFILE,
];

const ensureFreshGuestToken = async () => {
  if (!authStorage.isGuest()) return;

  const expiry = authStorage.getAccessTokenExpiry();
  if (expiry && expiry - Date.now() > 30_000) return;

  try {
    await refreshTokens();
  } catch {
    // refreshTokens() already handles logout on a rejected refresh token.
  }
};

axiosInstance.interceptors.request.use(
  async (config) => {
    if (config.url && GUEST_UPGRADE_ROUTES.includes(config.url)) {
      await ensureFreshGuestToken();
    }

    const token = authStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const logoutLocal = () => {
  authStorage.clear();
  delete axiosInstance.defaults.headers.Authorization;
};

const forceLogoutRedirect = () => {
  logoutLocal();
  if (typeof window !== "undefined") {
    window.location.href = "/sign-in";
  }
};

let refreshPromise: Promise<string> | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// True only when the server has explicitly rejected the refresh token
// (expired/revoked/invalid). Anything else (network error, timeout, 5xx,
// CORS hiccup) is transient and should be retried, not treated as logout.
//
// This backend returns 400 (not 401/403) for an invalid/expired refresh
// token, so it's included here too — otherwise an invalid refresh token
// gets treated as "transient," retried 3x, and never actually logs the
// user out or clears the bad tokens.
const isAuthRejection = (error: unknown) => {
  const httpStatus = axios.isAxiosError(error) ? error.response?.status : undefined;
  return httpStatus === 400 || httpStatus === 401 || httpStatus === 403;
};

// ─── Cross-tab refresh coordination ────────────────────────────────────────
// Multiple tabs can be open on the same account, each with its own
// independent auto-refresh timer (see useAutoRefresh). If two tabs try to
// refresh at once and the backend rotates refresh tokens (single-use), the
// tab that loses the race sends an already-consumed refresh token, gets a
// 400 back, and — because that's treated as an auth rejection above —
// immediately force-logs-out and wipes localStorage for every tab, not just
// itself. This lock makes one tab the "leader" that actually talks to the
// backend; the other tabs just wait for the leader to write new tokens to
// localStorage and reuse them instead of racing it.
const REFRESH_LOCK_KEY = "auth:refreshLock";
const REFRESH_LOCK_TTL_MS = 10_000;

const isRefreshLockHeld = (): boolean => {
  if (typeof window === "undefined") return false;
  const raw = localStorage.getItem(REFRESH_LOCK_KEY);
  if (!raw) return false;
  return Date.now() - Number(raw) < REFRESH_LOCK_TTL_MS;
};

const acquireRefreshLock = () => {
  if (typeof window !== "undefined") {
    localStorage.setItem(REFRESH_LOCK_KEY, String(Date.now()));
  }
};

const releaseRefreshLock = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem(REFRESH_LOCK_KEY);
  }
};

// Follower tabs poll localStorage for the token the leader tab writes,
// instead of making their own refresh request.
const waitForTokenFromLeader = async (previousAccessToken: string | null): Promise<string> => {
  const start = Date.now();

  while (Date.now() - start < REFRESH_LOCK_TTL_MS) {
    await sleep(150);

    const current = authStorage.getAccessToken();
    if (current && current !== previousAccessToken) {
      return current;
    }

    // Leader finished (or its lock expired) without ever updating tokens —
    // stop waiting and let the caller fall through to its own attempt.
    if (!isRefreshLockHeld()) break;
  }

  throw new Error("Timed out waiting for another tab to refresh the token");
};

const requestNewTokens = async (refreshToken: string) => {
  // The backend's /auth/refresh-token endpoint requires the (expired) access
  // token alongside the refresh token, and returns a flat
  // { token, refreshToken, expiresAt } body — not the nested
  // { token: { token, refreshToken } } shape the login endpoints return.
  // Confirmed directly against the Swagger UI on 2026-07-11.
  const accessToken = authStorage.getAccessToken();

  // Flat before Dec 2026, inside { success, data } since: apiData reads both.
  const data = apiData<{ token?: string; refreshToken?: string }>(
    (
      await axios.post(`${baseUrl}/auth/refresh-token`, {
        token: accessToken,
        refreshToken,
      })
    ).data,
  );

  const newAccessToken = data.token;
  const newRefreshToken = data.refreshToken;

  if (!newAccessToken || !newRefreshToken) {
    throw new Error("refresh-token response missing token or refreshToken");
  }

  authStorage.setTokens(newAccessToken, newRefreshToken);
  axiosInstance.defaults.headers.Authorization = `Bearer ${newAccessToken}`;

  return newAccessToken as string;
};

// Refreshes the access token. Concurrent callers within the same tab share
// the same in-flight request instead of firing duplicate refresh calls.
// Concurrent callers across tabs defer to whichever tab wins the
// cross-tab lock (see above) instead of racing it with their own refresh
// token. Only logs the user out when the server explicitly rejects the
// refresh token; transient failures (network blips, timeouts, 5xx) are
// retried with backoff instead.
export const refreshTokens = async (): Promise<string> => {
  if (refreshPromise) return refreshPromise;

  const previousAccessToken = authStorage.getAccessToken();

  // Small random jitter before checking the lock. Tabs opened together tend
  // to have near-identical expiry timers and would otherwise all check the
  // (empty) lock at the same instant and all decide to become leader. The
  // jitter desyncs them so the check below actually catches the race.
  await sleep(Math.random() * 250);

  if (isRefreshLockHeld()) {
    refreshPromise = waitForTokenFromLeader(previousAccessToken).finally(() => {
      refreshPromise = null;
    });
    return refreshPromise;
  }

  const refreshToken = authStorage.getRefreshToken();

  if (!refreshToken) {
    forceLogoutRedirect();
    throw new Error("No refresh token available");
  }

  const MAX_ATTEMPTS = 3;

  acquireRefreshLock();

  refreshPromise = (async () => {
    let lastError: unknown;

    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          return await requestNewTokens(refreshToken);
        } catch (error) {
          lastError = error;

          if (isAuthRejection(error)) {
            forceLogoutRedirect();
            throw error;
          }

          if (attempt < MAX_ATTEMPTS) {
            await sleep(500 * attempt); // 500ms, 1000ms backoff
          }
        }
      }

      // All retries exhausted on transient errors — don't wipe the session,
      // just surface the error so the caller can decide (e.g. show "offline").
      throw lastError;
    } finally {
      releaseRefreshLock();
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
};

// ─── Guest trial ───────────────────────────────────────────────────────────
// Every response to a guest carries X-Guest-* headers; registered users get
// none. NOTE: the browser only lets us read them if the backend lists them
// in CORS Access-Control-Expose-Headers — until then these are undefined and
// the counters stay at what POST /auth/guest returned.
const SAVE_DATA_REMINDED_KEY = "motqin:saveDataReminded";

const readGuestHeaders = (response: AxiosResponse) => {
  if (typeof window === "undefined" || response.headers["x-guest"] !== "true") return;

  const studySessions = Number(response.headers["x-guest-remaining-studysessions"]);
  const spacedRepetitionSessions = Number(
    response.headers["x-guest-remaining-spacedrepetition"]
  );
  if (Number.isFinite(studySessions) && Number.isFinite(spacedRepetitionSessions)) {
    useGuestStore.getState().setRemaining({ studySessions, spacedRepetitionSessions });
  }

  const reminder = response.headers["x-guest-reminder"];
  const openSignup = () => useAuthGate.getState().open({ kind: "save_progress" });

  if (reminder === "last_free_use") {
    toast.warning(tx("هذه آخر محاولة مجانية لك", "This is your last free try"), {
      description: tx(
        "أنشئ حسابك المجاني لتكمل بلا حدود، وكل ما أنجزته يبقى معك.",
        "Create your free account to carry on without limits; everything you've done stays with you.",
      ),
      action: { label: tx("إنشاء حساب", "Sign up"), onClick: openSignup },
    });
  } else if (
    reminder === "save_your_data" &&
    response.config.method !== "get" &&
    !sessionStorage.getItem(SAVE_DATA_REMINDED_KEY)
  ) {
    // Once per visit — it comes back on every subject/lesson/question write.
    sessionStorage.setItem(SAVE_DATA_REMINDED_KEY, "1");
    toast.info(tx("احفظ ما أنجزته", "Save your work"), {
      description: tx(
        "أنت تستخدم متقن كزائر. أنشئ حساباً حتى لا تضيع بياناتك.",
        "You're using Motqin as a guest. Create an account so your data isn't lost.",
      ),
      action: { label: tx("إنشاء حساب", "Sign up"), onClick: openSignup },
    });
  }
};

// 403 registration_required / guest_limit_reached / subscription_required
// open the signup-or-subscribe popup instead of reading as an error.
// Screens that explain a plan limit inline, with their own link to the
// plans (the parent-report dialog).
// The planner's week performance falls back to its own numbers when the plan
// lacks PerformanceRange, so it never pops the plans dialog on page load.
const PLAN_PROMPT_SKIP = [
  /\/tracking-tables\/.*(prepare-report|\/reports\/)/,
  /\/study-plan\/user-performance-by-range/,
];

// 403 quota_exhausted / not_in_plan from any feature: offer the plans.
const openPlanPromptFor = (error: unknown) => {
  const planError = getPlanLimitError(error);
  if (!planError || typeof window === "undefined") return false;
  const url = axios.isAxiosError(error) ? error.config?.url ?? "" : "";
  if (PLAN_PROMPT_SKIP.some((pattern) => pattern.test(url))) return false;

  useAuthGate.getState().open({
    kind: planError.code,
    feature: planError.feature,
    message: planError.message,
    resetsAt: planError.resetsAt,
    // Following students is sold in the mentor plans.
    offersHref: planError.feature === "Mentees" ? "/subscription?audience=Mentor" : "/subscription",
  });
  return true;
};

const openAuthGateFor = (error: unknown) => {
  if (openPlanPromptFor(error)) return true;
  const gateError = getAuthGateError(error);
  if (!gateError || typeof window === "undefined") return false;

  if (gateError.code === "guest_limit_reached") {
    const feature = (gateError.feature ?? "").toLowerCase();
    const { patchRemaining } = useGuestStore.getState();
    if (feature.includes("spaced")) patchRemaining({ spacedRepetitionSessions: 0 });
    else if (feature.includes("study")) patchRemaining({ studySessions: 0 });
  }

  useAuthGate.getState().open({
    kind: gateError.code,
    feature: gateError.feature,
    message: gateError.message,
  });
  return true;
};

axiosInstance.interceptors.response.use(
  (response) => {
    readGuestHeaders(response);
    // { success: true, data, code: "goal_deleted" }: a confirmation the user
    // should see. Noted for toastSuccess; the body is left as it came.
    const body = response.data as { success?: unknown; code?: unknown } | null;
    if (body && typeof body === "object" && body.success === true && typeof body.code === "string" && body.code) {
      noteSuccessCode(body.code);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (openAuthGateFor(error)) {
      return Promise.reject(error);
    }

    // A first-attempt 401 is handled silently (token refresh + retry) —
    // don't toast it, the user should never see it if the refresh succeeds.
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      // The token this request was sent with might already be stale
      // because another tab refreshed it in the meantime. If localStorage
      // has a newer token than the one that got rejected, just retry with
      // that instead of kicking off (or waiting on) another refresh.
      const requestToken = (originalRequest.headers?.Authorization as string | undefined)?.replace(
        "Bearer ",
        ""
      );
      const currentToken = authStorage.getAccessToken();

      if (currentToken && requestToken && currentToken !== requestToken) {
        originalRequest.headers.Authorization = `Bearer ${currentToken}`;
        return axiosInstance(originalRequest);
      }

      try {
        const newAccessToken = await refreshTokens();
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        showApiErrorToast(refreshError);
        return Promise.reject(refreshError);
      }
    }

    // Everything else — 400/403/404/409/422/500/network errors, and a 401
    // that already went through a failed refresh — surfaces as a toast.
    showApiErrorToast(error);
    return Promise.reject(error);
  }
);

export default axiosInstance;