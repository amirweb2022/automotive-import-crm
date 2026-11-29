import { describe, expect, it } from "vitest";
import { normalizeSearchDigits } from "./search";

describe("vehicle search digits", () => {
  it("normalizes Persian and Arabic numerals while leaving text and ASCII values intact", () => {
    expect(normalizeSearchDigits("شاسی ۱۲۳٤٥٦")).toBe("شاسی 123456");
    expect(normalizeSearchDigits("VIN-000123")).toBe("VIN-000123");
  });
});
