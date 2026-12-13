import { beforeEach, describe, expect, it, vi } from "vitest";
import axiosInstance from "../lib/axios";
import { paymentService } from "./payment.service";

vi.mock("../lib/axios", () => ({ default: { post: vi.fn() } }));

const post = vi.mocked(axiosInstance.post);
const keys = () => post.mock.calls.map((call) => call[2]?.headers?.["Idempotency-Key"]);

describe("payment attempts", () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: { success: true, data: {} } });
  });

  it("reuses an unanswered purchase key and retires it after success", async () => {
    post.mockRejectedValueOnce(new Error("lost response"));
    await expect(paymentService.purchase("1", 3, null, ["B", "A"])).rejects.toThrow();
    await paymentService.purchase("1", 3, null, ["A", "B"]);
    await paymentService.purchase("1", 3, null, ["A", "B"]);
    const [first, retry, next] = keys();
    expect(first).toBeTruthy();
    expect(retry).toBe(first);
    expect(next).not.toBe(first);
    expect(post.mock.calls[0][1]).toEqual(post.mock.calls[1][1]);
  });

  it("separates coupons, kept groups and accounts", async () => {
    post.mockRejectedValue(new Error("timeout"));
    await Promise.allSettled([
      paymentService.purchase("2", 3, null, ["A"]),
      paymentService.purchase("2", 3, "SAVE", ["A"]),
      paymentService.purchase("2", 3, null, ["B"]),
      paymentService.purchase("3", 3, null, ["A"]),
    ]);
    expect(new Set(keys()).size).toBe(4);
  });

  it("keeps a pending top-up key for retries and separates amounts and methods", async () => {
    post.mockRejectedValue({ isAxiosError: true, response: { status: 409 } });
    for (const input of [{ amount: 50 }, { amount: 50 }, { amount: 60 }, { amount: 50, method: "kiosk" }] as const) {
      await expect(paymentService.startRecharge("4", input)).rejects.toBeDefined();
    }
    expect(keys()[0]).toBe(keys()[1]);
    expect(new Set(keys()).size).toBe(3);
  });
});
