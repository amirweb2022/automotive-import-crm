import { describe, expect, it } from "vitest";
import { reportQuerySchema } from "./validation";

describe("reportQuerySchema", () => {
  it("defaults to a 30 day analysis and a bounded page", () => {
    expect(reportQuerySchema.parse({}).windowDays).toBe(30);
    expect(reportQuerySchema.parse({}).pageSize).toBe(25);
  });

  it("rejects analysis windows and date intervals beyond 365 days", () => {
    expect(reportQuerySchema.safeParse({ windowDays: 366 }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ from: "2025-01-01T00:00:00Z", to: "2026-01-02T00:00:00Z" }).success).toBe(false);
  });

  it("rejects invalid page bounds and shipment statuses", () => {
    expect(reportQuerySchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ status: "NOT_A_STATUS" }).success).toBe(false);
  });

  it("rejects filter and report combinations that have no defined meaning", () => {
    expect(reportQuerySchema.safeParse({ report: "clearance", voyageId: "v-1" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ report: "clearance", destination: "Jolfa" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ report: "overview", from: "2026-11-01T00:00:00Z" }).success).toBe(false);
  });
});
