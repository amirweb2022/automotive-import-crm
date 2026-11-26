import { describe, expect, it } from "vitest";
import { assignmentSchema, carrierSchema, caseSchema, parkingSchema, tripSchema, voyageUpdateSchema } from "./validation";

describe("optional transport form fields", () => {
  it("requires a distinct non-empty set of shipment cases for a carrier trip", () => {
    const trip = { carrierId: "carrier-1", destination: "Jolfa", plannedDepartureAt: "2026-11-25", estimatedArrivalAt: "2026-11-27", shipmentCaseIds: ["case-1", "case-2"] };
    expect(tripSchema.parse(trip).shipmentCaseIds).toEqual(["case-1", "case-2"]);
    expect(tripSchema.safeParse({ ...trip, shipmentCaseIds: [] }).success).toBe(false);
    expect(tripSchema.safeParse({ ...trip, shipmentCaseIds: ["case-1", "case-1"] }).success).toBe(false);
  });
  it("rejects duplicate case IDs in post-creation manifest updates", () => {
    expect(assignmentSchema.safeParse({ shipmentCaseIds: ["case-1", "case-1"] }).success).toBe(false);
    expect(assignmentSchema.safeParse({ shipmentCaseIds: ["case-1", "case-2"] }).success).toBe(true);
  });
  it("accepts blank notes and normalizes them to null", () => {
    expect(caseSchema.parse({ vehicleIds: ["v1"], notes: "   " }).notes).toBeNull();
    expect(carrierSchema.parse({ registrationPlate: "P1", driverName: "Driver", capacity: 1, notes: "" }).notes).toBeNull();
  });

  it("does not reject blank optional edit fields and leaves omitted values absent", () => {
    expect(voyageUpdateSchema.parse({})).toEqual({});
    const parsed = voyageUpdateSchema.parse({ vesselName: "   ", notes: "" });
    expect(parsed.vesselName).toBeUndefined();
    expect(parsed.notes).toBeNull();
  });

  it("preserves validation for required transport fields", () => {
    expect(parkingSchema.safeParse({ parkingLocation: "   " }).success).toBe(false);
    expect(carrierSchema.safeParse({ registrationPlate: "", driverName: "Driver", capacity: 1 }).success).toBe(false);
  });

  it("accepts empty optional date and choice controls as null", () => {
    const parsed = caseSchema.parse({ vehicleIds: ["v1"], estimatedArrivalAt: "", clearanceResponsibility: "" });
    expect(parsed.estimatedArrivalAt).toBeNull();
    expect(parsed.clearanceResponsibility).toBeNull();
  });
});
