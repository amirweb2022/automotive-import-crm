import { describe, expect, it } from "vitest";
import { financeQuerySchema } from "./finance-validation";
describe("finance filters", () => {
  it("accepts filters and normalizes currency", () => expect(financeQuerySchema.parse({ currency: "usd" }).currency).toBe("USD"));
  it("rejects intervals longer than 365 days and invalid statuses", () => {
    expect(financeQuerySchema.safeParse({ from: "2025-01-01T00:00:00Z", to: "2026-01-02T00:00:00Z" }).success).toBe(false);
    expect(financeQuerySchema.safeParse({ status: "CANCELLED" }).success).toBe(false);
  });
});
