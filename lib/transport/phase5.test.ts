import { describe, expect, it } from "vitest";
import { closeCaseSchema, handoverSchema, parkingSchema, responsibilitySchema, etaSchema } from "./validation";

describe("shipment handover and closure validation", () => {
  it("requires a reason for clearance responsibility changes", () => {
    expect(responsibilitySchema.safeParse({ responsibility: "CUSTOMER", reason: "" }).success).toBe(false);
    expect(responsibilitySchema.safeParse({ responsibility: "COMPANY", reason: "تصمیم مشتری" }).success).toBe(true);
  });
  it("requires a recipient and timestamp for document handover", () => {
    expect(handoverSchema.safeParse({ recipientName: "", handedOverAt: "" }).success).toBe(false);
    expect(handoverSchema.safeParse({ recipientName: "نماینده", handedOverAt: "2026-11-22T10:00:00Z" }).success).toBe(true);
  });
  it("validates ETA, parking, and optional closure reason contracts", () => {
    expect(etaSchema.safeParse({ estimatedArrivalAt: "2026-12-01T10:00:00Z" }).success).toBe(true);
    expect(parkingSchema.safeParse({ parkingLocation: "محوطه ۲" }).success).toBe(true);
    expect(parkingSchema.safeParse({ parkingLocation: " " }).success).toBe(false);
    expect(closeCaseSchema.safeParse({}).success).toBe(true);
  });
});
