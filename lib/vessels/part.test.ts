import { describe, expect, it } from "vitest";
import { formatPart, normalizePartNumber } from "./part";

describe("vessel shipment parts", () => {
  it.each([["34", "34"], ["۳۴", "34"], ["٣٤", "34"], ["0034", "34"]])(
    "normalizes %s to %s",
    (input, expected) => expect(normalizePartNumber(input)).toBe(expected),
  );
  it("allows an absent part and rejects non-positive or malformed values", () => {
    expect(normalizePartNumber("")).toBeNull();
    for (const input of ["0", "-1", "1.5", "abc", "9223372036854775808"]) {
      expect(() => normalizePartNumber(input)).toThrow();
    }
  });
  it("formats assigned and unassigned values in Persian", () => {
    expect(formatPart("34")).toBe("پارت ۳۴");
    expect(formatPart(null)).toBe("تعیین نشده");
  });
});
