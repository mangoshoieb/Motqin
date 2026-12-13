// "اشتراكك على كيفك" prices, checked against the examples in the Payments
// and Customisable Plans guides (S2 · 1 month, 179 EGP).
import { describe, expect, it } from "vitest";
import { arabicPlanTitle, bundleName, customPrice, fromPrice, keptGroupsParam, perMonthPrice, pricedPlan } from "./payments";
import { setActiveLanguage } from "./i18n";
import { Bundle, BundleGroup } from "../types/payment.types";

const group = (name: string, discountPercent: number | null): BundleGroup => ({
  group: name,
  removable: discountPercent !== null,
  discountPercent,
  saving: null,
  features: [],
});

const s2 = {
  price: 179,
  customizable: true,
  groups: [
    group("StudyPlanner", 25),
    group("SpacedRepetition", 30),
    group("DistractionBlocker", 15),
    group("Mentor", 10),
  ],
} as unknown as Bundle;

it("prefers supplied English names while retaining catalogue fallbacks", () => {
  const bundle = { ...s2, kind: "Paid" as const, code: "S2-6M", title: "متقن", titleEn: "Study Plus" };
  try {
    setActiveLanguage("en");
    expect(bundleName(bundle)).toBe("Study Plus");
    expect(bundleName({ ...bundle, titleEn: " " })).toContain("Motqin");
    expect(arabicPlanTitle("عنوان", "Custom title")).toBe("Custom title");
  } finally {
    setActiveLanguage("ar");
  }
  expect(arabicPlanTitle("عنوان", "Custom title")).toBe("عنوان");
});

describe("customPrice", () => {
  it("is the full price with nothing taken off", () => {
    expect(customPrice(s2, [])).toBe(179);
  });

  it("matches the guide's examples", () => {
    expect(customPrice(s2, ["DistractionBlocker"])).toBe(153);
    expect(customPrice(s2, ["Mentor"])).toBe(162);
    expect(customPrice(s2, ["StudyPlanner"])).toBe(135);
    expect(customPrice(s2, ["SpacedRepetition", "DistractionBlocker", "Mentor"])).toBe(81);
  });

  it("is at least 1 EGP below the full price once anything is off", () => {
    const cheap = { ...s2, price: 10, groups: [group("A", 5), group("B", 5)] } as unknown as Bundle;
    expect(customPrice(cheap, ["A"])).toBe(9);
  });

  it("ignores groups the plan can't drop", () => {
    expect(customPrice(s2, ["TrackingTables"])).toBe(179);
  });
});

describe("fromPrice", () => {
  it("keeps only the cheapest main feature", () => {
    // Everything off but Mentor (10%): 70% off → ceil(179 × 0.30) = 54.
    expect(fromPrice(s2)).toBe(54);
  });

  it("is null for a plan sold whole", () => {
    expect(fromPrice({ ...s2, customizable: false } as Bundle)).toBeNull();
  });
});

describe("pricedPlan", () => {
  const preview = (listPrice: number, discountPercent: number, discountAmount: number, couponError: string | null = null) => ({
    operation: "Purchase" as const,
    listPrice,
    discountPercent,
    discountAmount,
    couponError,
    blockedReason: null,
  });

  it("takes the coupon off the price after features, like checkout's summary", () => {
    // S2 without the planner (179 − 44 = 135), then a 30% coupon: 94.5.
    const priced = pricedPlan(s2, ["StudyPlanner"], preview(135, 30, 40.5), true);
    expect(priced).toMatchObject({ listPrice: 135, featuresSaving: 44, couponSaving: 40.5, couponPercent: 30, price: 94.5 });
  });

  it("works the coupon out locally while a new preview loads", () => {
    // The last preview was for the whole plan; the planner was just switched off.
    const priced = pricedPlan(s2, ["StudyPlanner"], preview(179, 30, 53.7), false);
    expect(priced.price).toBe(94.5);
  });

  it("ignores a coupon the preview refused", () => {
    expect(pricedPlan(s2, ["DistractionBlocker"], preview(153, 0, 0, "coupon_invalid"), true).price).toBe(153);
  });

  it("is the plain feature price with no preview", () => {
    expect(pricedPlan(s2, ["Mentor"], null, true).price).toBe(162);
  });
});

describe("perMonthPrice", () => {
  it("is exact for one month and whole pounds for longer terms", () => {
    expect(perMonthPrice(94.5, 1)).toBe(94.5);
    expect(perMonthPrice(899, 6)).toBe(150);
  });
});

describe("keptGroupsParam", () => {
  it("is null when every removable main feature is kept", () => {
    expect(keptGroupsParam(s2, ["StudyPlanner", "SpacedRepetition", "DistractionBlocker", "Mentor"])).toBeNull();
  });

  it("lists the kept ones in the plan's order", () => {
    expect(keptGroupsParam(s2, ["Mentor", "StudyPlanner"])).toEqual(["StudyPlanner", "Mentor"]);
  });
});
