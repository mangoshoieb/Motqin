// Coded API errors ({ error: { code, details } }) carry an English message
// meant for developers. What the user reads comes from the server's Arabic
// catalogue (GET /lookups/error-codes), with the API guides' copy for codes
// the catalogue doesn't list yet.
import { describe, expect, it } from "vitest";
import { getApiErrorMessage, getPlanLimitError } from "./api-error";
import { setActiveLanguage } from "./i18n";
import { setErrorCatalogue } from "./error-codes";

// The bit of an AxiosError getApiErrorMessage reads.
const apiError = (status: number, data: unknown) => ({
  isAxiosError: true,
  response: { status, data },
});

describe("getApiErrorMessage with coded errors", () => {
  it.each([["rate_limited", 121], ["cooldown", "00:02:01"]])("shows the rounded wait for %s without offering plans", (code, retryAfter) => {
    const error = apiError(403, { error: { code, details: { retryAfter } } });
    expect(getPlanLimitError(error)).toBeNull();
    try {
      setActiveLanguage("en");
      expect(getApiErrorMessage(error)).toBe("Try again in 3 minutes");
    } finally {
      setActiveLanguage("ar");
    }
    expect(getApiErrorMessage(error)).toContain("3");
  });

  it("shows the catalogue's Arabic message, never the English one", () => {
    setErrorCatalogue([
      { code: "blocker_locked", status: 400, group: "Mentors", message: "إعدادات مانع التشتت مقفلة" },
    ]);
    const error = apiError(400, {
      success: false,
      data: null,
      error: { code: "blocker_locked", message: "Your mentor locked these settings." },
    });
    expect(getApiErrorMessage(error)).toBe("إعدادات مانع التشتت مقفلة");
  });

  it("reads a flat { code } body the same way", () => {
    setErrorCatalogue([
      { code: "table_not_found", status: 404, group: "TrackingTables", message: "الجدول غير موجود" },
    ]);
    expect(getApiErrorMessage(apiError(404, { code: "table_not_found", message: "x" }))).toBe("الجدول غير موجود");
  });

  it("falls back to the guide's copy for codes the catalogue doesn't list yet", () => {
    setErrorCatalogue([]);
    const error = apiError(400, { error: { code: "no_tables_chosen", message: "Choose a table." } });
    expect(getApiErrorMessage(error)).toBe("اختر جدولاً واحداً على الأقل أو كل الجداول");
  });

  it("names the missing permission on assistant_permission_missing", () => {
    setErrorCatalogue([]);
    const error = apiError(403, {
      error: {
        code: "assistant_permission_missing",
        message: "The teacher hasn't given you the EditTables permission.",
        details: { permission: "EditTables" },
      },
    });
    expect(getApiErrorMessage(error)).toBe("ليس لديك صلاحية لهذا الإجراء: تعديل الجداول والأعمدة");
  });

  // The contract: user-facing text comes from the code lists only, so an
  // uncoded message falls back to the status text.
  it("uses the status fallback when there's no code", () => {
    const message = getApiErrorMessage(apiError(400, { success: false, message: "رسالة عادية" })); // i18n-ok
    expect(message).not.toBe("رسالة عادية"); // i18n-ok
    expect(message).toBe(getApiErrorMessage(apiError(400, {})));
  });

  it("lets an unknown code fall through to the status fallback, not the English text", () => {
    setErrorCatalogue([]);
    const error = apiError(400, { error: { code: "brand_new_code", message: "English only" } });
    expect(getApiErrorMessage(error)).not.toBe("English only");
  });
});
