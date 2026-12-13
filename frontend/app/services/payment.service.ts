import { isAxiosError } from "axios";
import axiosInstance from "../lib/axios";
import { PAYMENT_ROUTES as R } from "../constants/payment.constants";
import {
  Bundle,
  BundleAudience,
  MySubscription,
  Paged,
  PartnerReport,
  PurchasePreview,
  PurchaseResult,
  Recharge,
  RechargeMethod,
  RechargeStart,
  UserSubscription,
  Wallet,
  WalletTransaction,
} from "../types/payment.types";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

// Payment endpoints answer { success, data, error }.
export const unwrap = <T>(body: ApiEnvelope<T> | T): T =>
  body && typeof body === "object" && "data" in body && "success" in body
    ? (body as ApiEnvelope<T>).data
    : (body as T);

const get = async <T>(url: string, params?: object) =>
  unwrap<T>((await axiosInstance.get<ApiEnvelope<T> | T>(url, { params })).data);

const post = async <T>(url: string, body?: unknown) =>
  unwrap<T>((await axiosInstance.post<ApiEnvelope<T> | T>(url, body)).data);

// Keep an unanswered attempt across dialog closes and reloads in this tab.
// Different request bodies must never share a key, even during concurrent retries.
const pending = new Map<string, string>();

async function paymentPost<T>(url: string, userId: string, body: object): Promise<T> {
  const slot = JSON.stringify(["motqin-payment", userId, url, body]);
  let key = pending.get(slot);
  try {
    key ??= sessionStorage.getItem(slot) ?? undefined;
  } catch {
    // Storage may be blocked. The in-memory key still covers retries.
  }
  key ??= crypto.randomUUID();
  pending.set(slot, key);
  try {
    sessionStorage.setItem(slot, key);
  } catch {
    // Keep using the in-memory key.
  }

  const finish = () => {
    if (pending.get(slot) !== key) return;
    pending.delete(slot);
    try {
      sessionStorage.removeItem(slot);
    } catch {
      // Storage unavailable.
    }
  };

  try {
    const response = await axiosInstance.post<ApiEnvelope<T> | T>(url, body, {
      headers: { "Idempotency-Key": key },
    });
    finish();
    return unwrap<T>(response.data);
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    // A timeout, in-progress request, or server failure can still have charged.
    if (status && status >= 400 && status < 500 && status !== 408 && status !== 409) finish();
    throw error;
  }
}

const list = <T>(value: T[] | null | undefined) => (Array.isArray(value) ? value : []);

export const paymentService = {
  // --- Plans ---
  listBundles: async (audience?: BundleAudience) =>
    list(await get<Bundle[]>(R.BUNDLES, audience ? { audience } : undefined)),
  getBundle: (id: number) => get<Bundle>(R.BUNDLE(id)),

  // --- Wallet ---
  getWallet: () => get<Wallet>(R.WALLET),
  listTransactions: (page: number, pageSize: number) =>
    get<Paged<WalletTransaction>>(R.WALLET_TRANSACTIONS, { page, pageSize }),
  // method "kiosk" = pay cash at an outlet; left out = card and mobile wallets.
  startRecharge: (userId: string, { amount, method }: { amount: number; method?: RechargeMethod }) =>
    paymentPost<RechargeStart>(R.RECHARGE, userId, method ? { amount, method } : { amount }),
  getRecharge: (reference: string) => get<Recharge>(R.RECHARGE_STATUS(reference)),

  // --- Subscription ---
  getMySubscription: () => get<MySubscription>(R.MY_SUBSCRIPTION),
  listHistory: async () => list(await get<UserSubscription[]>(R.SUBSCRIPTION_HISTORY)),
  // groups: the main features to keep on a customisable plan; null = whole.
  preview: (bundleId: number, couponCode: string | null, groups: string[] | null = null) =>
    post<PurchasePreview>(R.PREVIEW, { bundleId, couponCode: couponCode || null, groups }),
  purchase: (userId: string, bundleId: number, couponCode: string | null, groups: string[] | null = null) =>
    paymentPost<PurchaseResult>(R.PURCHASE, userId, { bundleId, couponCode: couponCode || null, groups: groups?.slice().sort() ?? null }),

  // --- Partner dashboard ---
  getMyPartnerReport: (from?: string, to?: string) =>
    get<PartnerReport>(R.MY_PARTNER, { ...(from ? { from } : {}), ...(to ? { to } : {}) }),
};
