import { describe, expect, it } from "vitest";
import { carrierSchema, caseSchema, pageSchema, voyageSchema } from "./validation";

describe("shipment case creation contract", () => {
  it("requires a non-empty, unique set of vehicle IDs", () => {
    const input = { vehicleIds: ["vehicle-1", "vehicle-2"] };
    expect(caseSchema.parse(input).vehicleIds).toEqual(input.vehicleIds);
    expect(caseSchema.safeParse({ vehicleIds: [] }).success).toBe(false);
    expect(caseSchema.safeParse({ vehicleIds: ["vehicle-1", "vehicle-1"] }).success).toBe(false);
    expect(caseSchema.safeParse({ vehicleId: "vehicle-1" }).success).toBe(false);
  });
});

describe("generated identifier create contracts", () => {
  it("accepts voyage creation without a client-supplied identifier", () => {
    const parsed = voyageSchema.parse({ vesselName: "Test Vessel", estimatedDepartureAt: "2026-11-25", estimatedArrivalAt: "2026-11-28" });
    expect("identifier" in parsed).toBe(false);
  });
  it("allows an optional unique voyage manifest at creation", () => {
    const base = { vesselName: "Test Vessel", estimatedDepartureAt: "2026-11-25", estimatedArrivalAt: "2026-11-28" };
    expect(voyageSchema.parse(base).shipmentCaseIds).toBeUndefined();
    expect(voyageSchema.parse({ ...base, shipmentCaseIds: ["case-1", "case-2"] }).shipmentCaseIds).toEqual(["case-1", "case-2"]);
    expect(voyageSchema.safeParse({ ...base, shipmentCaseIds: ["case-1", "case-1"] }).success).toBe(false);
  });
  it("accepts carrier creation without a client-supplied identifier", () => {
    const parsed = carrierSchema.parse({ registrationPlate: "12الف34", driverName: "Driver", capacity: 4 });
    expect("identifier" in parsed).toBe(false);
  });
});

describe("transport search contract", () => {
  it("normalizes Persian and Arabic chassis digits before database search", () => {
    expect(pageSchema.parse({ q: "\u0661\u0662\u0663\u0664\u0665\u0666" }).q).toBe("123456");
  });
});
