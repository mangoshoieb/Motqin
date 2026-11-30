import { describe, expect, it } from "vitest";
import { canonicalPhone, cleanPhoneInput, phoneCountry, phoneForApi, samePhone } from "./phone";

describe("cleanPhoneInput", () => {
  it("keeps digits and one + at the start", () => {
    expect(cleanPhoneInput("010 0000-0221")).toBe("01000000221");
    expect(cleanPhoneInput("abc+966(50)")).toBe("+96650");
    expect(cleanPhoneInput("12+34")).toBe("1234");
  });

  it("turns Arabic digits into Latin", () => {
    expect(cleanPhoneInput("٠١٠٠٠٠٠٠٢٢١")).toBe("01000000221");
  });
});

describe("phoneForApi", () => {
  it("sends + code + the number as typed", () => {
    expect(phoneForApi({ dialCode: 20, number: "01000000241" })).toBe("+2001000000241");
    expect(phoneForApi({ dialCode: 20, number: "+966500000231" })).toBe("+20+966500000231");
    expect(phoneForApi({ dialCode: 965, number: "50012345" })).toBe("+96550012345");
  });

  it("is null with nothing typed", () => {
    expect(phoneForApi({ dialCode: 20, number: "" })).toBeNull();
    expect(phoneForApi({ dialCode: 20, number: "+" })).toBeNull();
  });
});

describe("canonicalPhone", () => {
  it("drops the leading 0 and a repeated code", () => {
    expect(canonicalPhone({ dialCode: 20, number: "01000000241" })).toBe("+201000000241");
    expect(canonicalPhone({ dialCode: 20, number: "201000000241" })).toBe("+201000000241");
    expect(canonicalPhone({ dialCode: 20, number: "+966500000231" })).toBe("+966500000231");
  });
});

describe("phoneCountry", () => {
  const countries = [
    { value: 1, dialCode: 20 },
    { value: 19, dialCode: 1 },
    { value: 2, dialCode: 966 },
  ];

  it("uses the picked country", () => {
    expect(phoneCountry({ dialCode: 20, number: "01000000241" }, countries)?.value).toBe(1);
    expect(phoneCountry({ dialCode: 1, number: "2015550123", countryValue: 19 }, countries)?.value).toBe(19);
  });

  it("uses a code typed with the number", () => {
    expect(phoneCountry({ dialCode: 20, number: "+966500000231" }, countries)?.value).toBe(2);
  });
});

describe("samePhone", () => {
  it("matches the international form to the old local one", () => {
    expect(samePhone("01000000221", "+201000000221")).toBe(true);
    expect(samePhone("+966500000123", "+966500000123")).toBe(true);
    expect(samePhone("01000000221", "+966500000123")).toBe(false);
  });
});
