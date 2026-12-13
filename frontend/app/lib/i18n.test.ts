import { describe, expect, it } from "vitest";
import { languageFromQuery } from "./i18n";

describe("languageFromQuery", () => {
  it("reads ar / en from ?lang=", () => {
    expect(languageFromQuery("ar")).toBe("ar");
    expect(languageFromQuery(" EN ")).toBe("en");
  });

  it("ignores anything else", () => {
    expect(languageFromQuery("fr")).toBeNull();
    expect(languageFromQuery("")).toBeNull();
    expect(languageFromQuery(null)).toBeNull();
  });
});
