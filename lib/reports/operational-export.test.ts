import { describe, expect, it } from "vitest";
import { operationalColumns } from "./operational-export";

describe("operational export row mappings", () => {
  it("exports a shipment case and its single vehicle by user-facing identifiers", () => {
    const row = { id: "case-db-id", identifier: "SHP-000001", status: "AT_SEA", lifecycle: "OPEN", vehicle: { identifier: "VEH-000001", vin: "000123", manufacturer: "A", model: "One", vesselName: "Ocean Star", partNumber: "34" } };
    const column = operationalColumns.shipments;
    expect(column.values(row).slice(0, 7)).toEqual(["SHP-000001", "VEH-000001", "000123", "Ocean Star", "پارت ۳۴", "A", "One"]);
    expect(column.headers[2]).not.toBe("");
  });

  it("exports vehicle counts rather than case assignment counts for sea and land reports", () => {
    const row = { vehicleCount: 5, assignments: [{}, {}] };
    expect(operationalColumns.sea.values(row).at(-1)).toBe(5);
    expect(operationalColumns.land.values(row).at(-1)).toBe(5);
  });

  it("uses singleton vehicle and generated identifiers in clearance exports", () => {
    const row = { status: "IN_CLEARANCE", clearanceResponsibility: "COMPANY", shipmentCase: { identifier: "SHP-000001" }, vehicle: { identifier: "VEH-000001", vin: "000123" }, clearance: { identifier: "CLR-000001", startedAt: new Date("2026-11-22T00:00:00Z") } };
    const values = operationalColumns.clearance.values(row);
    expect(values.slice(0, 4)).toEqual(["SHP-000001", "CLR-000001", "VEH-000001", "000123"]);
    expect(values[8]).toEqual(row.clearance.startedAt);
  });
});
