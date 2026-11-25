import { describe, expect, it } from "vitest";
import { dateOnlyToDate, instantToTehranDate, tehranDateBounds } from "@/lib/date-only";

describe("date-only values", () => {
  it("parses ISO dates as UTC calendar values without local timezone shifts", () => {
    expect(dateOnlyToDate("2026-03-20").toISOString()).toBe("2026-03-20T00:00:00.000Z");
  });

  it("maps legacy instants to the Tehran calendar date", () => {
    expect(instantToTehranDate("2026-03-19T21:00:00.000Z")).toBe("2026-03-20");
  });

  it("returns inclusive Tehran day bounds across a date boundary", () => {
    expect(tehranDateBounds("2026-03-20", "2026-03-20")).toEqual({
      from: new Date("2026-03-19T20:30:00.000Z"),
      toExclusive: new Date("2026-03-20T20:30:00.000Z"),
    });
  });

  it("rejects malformed or impossible calendar dates", () => {
    expect(() => dateOnlyToDate("2026-02-30")).toThrow();
  });
});
