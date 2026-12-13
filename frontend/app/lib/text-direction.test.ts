import { describe, expect, it } from "vitest";
import { textDirOf } from "./text-direction";

describe("textDirOf", () => {
  it("follows the first strong letter", () => {
    expect(textDirOf("قانون نيوتن")).toBe("rtl");
    expect(textDirOf("Newton's law")).toBe("ltr");
    expect(textDirOf("12 - قانون Newton")).toBe("rtl");
    expect(textDirOf("(F = ma) قانون")).toBe("ltr");
  });

  it("leaves texts with no letter to the page", () => {
    expect(textDirOf("123 + 4")).toBeUndefined();
    expect(textDirOf("")).toBeUndefined();
    expect(textDirOf(null)).toBeUndefined();
  });
});
