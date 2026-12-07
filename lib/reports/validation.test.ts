import { describe, expect, it } from "vitest";
import { reportQuerySchema } from "./validation";

describe("reportQuerySchema", () => {
  it("defaults to a 30 day analysis and a bounded page", () => {
    expect(reportQuerySchema.parse({}).windowDays).toBe(30);
    expect(reportQuerySchema.parse({}).pageSize).toBe(25);
  });

  it("treats blank optional filter controls as omitted", () => {
    const parsed = reportQuerySchema.parse({ from: "", to: "", status: "", lifecycle: "", carrierId: "" });
    expect(parsed.from).toBeUndefined();
    expect(parsed.lifecycle).toBeUndefined();
  });

  it("accepts an inclusive single-day date range outside the overview report", () => {
    expect(reportQuerySchema.safeParse({ report: "shipments", from: "2026-11-22", to: "2026-11-22" }).success).toBe(true);
  });

  it("rejects analysis windows and date intervals beyond 365 days", () => {
    expect(reportQuerySchema.safeParse({ windowDays: 366 }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ from: "2025-01-01", to: "2026-01-02" }).success).toBe(false);
  });

  it("rejects invalid page bounds and shipment statuses", () => {
    expect(reportQuerySchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ status: "NOT_A_STATUS" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ status: "WAITING_FOR_CARRIER" }).success).toBe(true);
    expect(reportQuerySchema.safeParse({ status: "QUEUED_FOR_UNLOADING" }).success).toBe(true);
  });
  it("normalizes part filters and accepts independent vessel filters",()=>{
    expect(reportQuerySchema.parse({vesselName:"Sea Star",partNumber:"۳۴",q:"۳۴"})).toMatchObject({vesselName:"Sea Star",partNumber:"34",q:"34"});
    expect(reportQuerySchema.safeParse({partNumber:"0"}).success).toBe(false);
  });

  it("rejects filter and report combinations that have no defined meaning", () => {
    expect(reportQuerySchema.safeParse({ report: "clearance", voyageId: "v-1" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ report: "clearance", destination: "Jolfa" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ report: "overview", from: "2026-11-01" }).success).toBe(true);
    expect(reportQuerySchema.safeParse({ from: "2026-02-30" }).success).toBe(false);
  });
});
