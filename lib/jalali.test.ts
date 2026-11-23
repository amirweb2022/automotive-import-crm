import { describe, expect, it } from "vitest";
import { gregorianToJalali, isJalaliLeapYear, jalaliPartsToInstant, jalaliToGregorian, instantToJalaliParts } from "./jalali";

describe("Jalali date-time conversion", () => {
  it("maps Nowruz boundaries in both directions", () => {
    expect(gregorianToJalali(2025, 3, 21)).toEqual({ year: 1404, month: 1, day: 1 });
    expect(jalaliToGregorian(1404, 1, 1)).toEqual({ year: 2025, month: 3, day: 21 });
  });

  it("detects Jalali leap years and rejects Esfand 30 in common years", () => {
    expect(isJalaliLeapYear(1399)).toBe(true);
    expect(isJalaliLeapYear(1400)).toBe(false);
    expect(() => jalaliPartsToInstant({ year: 1400, month: 12, day: 30, hour: 12, minute: 0 })).toThrow(RangeError);
  });

  it("preserves the Tehran wall clock across midnight and returns the same instant", () => {
    const instant = jalaliPartsToInstant({ year: 1404, month: 1, day: 1, hour: 0, minute: 15 });
    expect(instant.toISOString()).toBe("2025-03-20T20:45:00.000Z");
    expect(instantToJalaliParts(instant)).toEqual({ year: 1404, month: 1, day: 1, hour: 0, minute: 15 });
  });

  it("serializes Tehran midnight boundaries as exact ISO instants", () => {
    const start = jalaliPartsToInstant({ year: 1404, month: 1, day: 1, hour: 0, minute: 0 });
    const end = jalaliPartsToInstant({ year: 1404, month: 1, day: 1, hour: 23, minute: 59 });
    expect(start.toISOString()).toBe("2025-03-20T20:30:00.000Z");
    expect(end.toISOString()).toBe("2025-03-21T20:29:00.000Z");
    expect(instantToJalaliParts(start, "Asia/Tehran")).toEqual({ year: 1404, month: 1, day: 1, hour: 0, minute: 0 });
  });

  it("uses explicit Tehran time regardless of the host timezone", () => {
    const tehran = jalaliPartsToInstant({ year: 1404, month: 6, day: 1, hour: 8, minute: 30 }, "Asia/Tehran");
    const utc = jalaliPartsToInstant({ year: 1404, month: 6, day: 1, hour: 8, minute: 30 }, "UTC");
    expect(tehran.getTime()).not.toBe(utc.getTime());
    expect(instantToJalaliParts(tehran, "Asia/Tehran")).toEqual({ year: 1404, month: 6, day: 1, hour: 8, minute: 30 });
  });

  it("rejects invalid month days and hours without shifting into another date", () => {
    expect(() => jalaliPartsToInstant({ year: 1404, month: 7, day: 31, hour: 12, minute: 0 })).toThrow(RangeError);
    expect(() => jalaliPartsToInstant({ year: 1404, month: 1, day: 1, hour: 24, minute: 0 })).toThrow(RangeError);
  });
});
