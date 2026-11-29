import { describe, expect, it } from "vitest";
import { canStartClearance } from "./rules";

describe("clearance start eligibility", () => {
  const base = { lifecycle: "OPEN", status: "ARRIVED_BEHIND_FENCE", clearanceResponsibility: "COMPANY", hasProcess: false };

  it("allows an open company-managed case that has arrived and has no process", () => {
    expect(canStartClearance(base)).toBe(true);
  });

  it.each([
    { ...base, clearanceResponsibility: "CUSTOMER" },
    { ...base, lifecycle: "CLOSED" },
    { ...base, status: "CLEARED" },
    { ...base, hasProcess: true },
  ])("rejects cases outside the eligible company-clearance state", (input) => {
    expect(canStartClearance(input)).toBe(false);
  });
});
