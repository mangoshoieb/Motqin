import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { otpErrorMessage, otpRetryAfterSeconds } from "./otp-errors";
import { authFieldErrors } from "./auth-field-errors";
import { useAuthStore } from "./auth.store";

const apiError = (status: number, data: unknown) =>
  new AxiosError("x", "ERR", undefined, undefined, {
    status,
    data,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

describe("429 waits come from the server", () => {
  it("otp_cooldown: the seconds left", () => {
    const error = apiError(429, { code: "otp_cooldown", retryAfterSeconds: 115, blocked: false });
    expect(otpRetryAfterSeconds(error)).toBe(115);
    expect(otpErrorMessage(error)).toBe("انتظر 115 ثانية قبل طلب رمز جديد.");
  });

  it("otp_blocked: minutes from retryAfterSeconds (1197 → 20)", () => {
    const error = apiError(429, { code: "otp_blocked", retryAfterSeconds: 1197, blocked: true });
    expect(otpErrorMessage(error)).toBe("طلبت رموزًا كثيرة. حاول مرة أخرى بعد 20 دقيقة.");
  });
});

describe("field errors", () => {
  it("turns a bare code into Arabic and a camelCase key into PascalCase", () => {
    const error = apiError(400, {
      success: false,
      data: null,
      error: { code: "validation_error", details: { phoneNumber: ["invalid_phone"] } },
    });
    expect(authFieldErrors(error)).toEqual({ PhoneNumber: "رقم الموبايل غير صحيح" });
  });

  it("keeps the server's Arabic text as it comes", () => {
    const message = "رقم الموبايل غير صحيح لـ الكويت. مثال: 50012345";
    const error = apiError(400, { error: { code: "validation_error", details: { PhoneNumber: [message] } } });
    expect(authFieldErrors(error)?.PhoneNumber).toBe(message);
  });
});

describe("resend countdown", () => {
  afterEach(() => vi.useRealTimers());

  it("every answer restarts it, even with the same seconds", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    useAuthStore.getState().setResendInfo(120, 2);
    expect(useAuthStore.getState().resendAt).toBe(1_000_000 + 120_000);

    vi.setSystemTime(1_000_000 + 200_000);
    useAuthStore.getState().setResendInfo(120, 1);
    expect(useAuthStore.getState().resendAt).toBe(1_200_000 + 120_000);
  });

  it("0 seconds (no SMS went out) leaves resend on", () => {
    vi.useFakeTimers();
    vi.setSystemTime(5_000);
    useAuthStore.getState().setResendInfo(0, 3);
    expect(useAuthStore.getState().resendAt).toBe(5_000);
  });
});
