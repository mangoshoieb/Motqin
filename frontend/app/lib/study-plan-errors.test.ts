import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { studyPlanErrorMessage } from "@/app/lib/study-plan-errors";

const refused = (status: number, data: unknown) =>
  new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

const coded = (status: number, code: string, message = "") =>
  refused(status, { success: false, data: null, error: { code, message } });

describe("studyPlanErrorMessage", () => {
  it("reads the message inside error (not body.message)", () => {
    const e = coded(400, "invalid_input", "Duration must be between 1 and 720 minutes");
    expect(studyPlanErrorMessage(e, "x")).toContain("720");
  });

  it("uses invalid_input when the message is unknown", () => {
    expect(studyPlanErrorMessage(coded(400, "invalid_input", "?"), "x")).not.toBe("x");
  });

  it("plan_not_found and plain 404", () => {
    expect(studyPlanErrorMessage(coded(404, "plan_not_found"), "x")).not.toBe("x");
    expect(studyPlanErrorMessage(refused(404, ""), "x")).not.toBe("x");
  });

  it("still reads an old { message } body", () => {
    expect(studyPlanErrorMessage(refused(400, { message: "Cannot plan for previous days" }), "x")).not.toBe("x");
  });

  it("falls back otherwise", () => {
    expect(studyPlanErrorMessage(refused(500, {}), "fallback")).toBe("fallback");
  });
});
