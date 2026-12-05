import { describe, expect, it } from "vitest";
import { financeQuerySchema } from "./finance-validation";
describe("finance filters", () => {
  it("accepts filters and normalizes currency", () => expect(financeQuerySchema.parse({ currency: "usd" }).currency).toBe("USD"));
  it("allows one-day inclusive date ranges", () => expect(financeQuerySchema.safeParse({ from: "2026-11-22", to: "2026-11-22" }).success).toBe(true));
  it("normalizes part filtering while preserving vessel filter values",()=>expect(financeQuerySchema.parse({vesselName:"Sea Star",partNumber:"٣٤"})).toMatchObject({vesselName:"Sea Star",partNumber:"34"}));
  it("treats blank optional filter controls as omitted", () => {
    const parsed = financeQuerySchema.parse({ from: "", to: "", currency: "", status: "" });
    expect(parsed.from).toBeUndefined();
    expect(parsed.currency).toBeUndefined();
  });
  it("rejects intervals longer than 365 days and invalid statuses", () => {
    expect(financeQuerySchema.safeParse({ from: "2025-01-01", to: "2026-01-02" }).success).toBe(false);
    expect(financeQuerySchema.safeParse({ from: "2026-02-30" }).success).toBe(false);
    expect(financeQuerySchema.safeParse({ status: "CANCELLED" }).success).toBe(false);
  });
});
