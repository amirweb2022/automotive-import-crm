import { describe, expect, it } from "vitest";
import { carrierSchema, voyageSchema } from "./validation";

describe("generated identifier create contracts", () => {
  it("accepts voyage creation without a client-supplied identifier", () => {
    const parsed = voyageSchema.parse({ vesselName: "Test Vessel", estimatedDepartureAt: "2026-11-25", estimatedArrivalAt: "2026-11-28" });
    expect("identifier" in parsed).toBe(false);
  });
  it("accepts carrier creation without a client-supplied identifier", () => {
    const parsed = carrierSchema.parse({ registrationPlate: "12الف34", driverName: "Driver", capacity: 4 });
    expect("identifier" in parsed).toBe(false);
  });
});
