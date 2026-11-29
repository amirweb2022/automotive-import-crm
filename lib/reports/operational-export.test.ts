import { describe, expect, it } from "vitest";
import { operationalColumns } from "./operational-export";

describe("operational export row mappings", () => {
  it("exports every vehicle in a grouped shipment case under a plural chassis heading", () => {
    const column = operationalColumns.shipments;
    const row = { id: "case-1", status: "AT_SEA", lifecycle: "OPEN", vehicles: [{ vehicle: { vin: "000123", manufacturer: "A", model: "One" } }, { vehicle: { vin: "000124", manufacturer: "B", model: "Two" } }] };
    expect(column.headers[1]).toMatch(/شاسی/);
    expect(column.values(row)[1]).toBe("000123، 000124");
    expect(column.values(row)[2]).toBe("A، B");
    expect(column.values(row)[3]).toBe("One، Two");
  });

  it("exports vehicle counts rather than case assignment counts for sea and land reports", () => {
    const row = { vehicleCount: 5, assignments: [{}, {}] };
    expect(operationalColumns.sea.values(row).at(-1)).toBe(5);
    expect(operationalColumns.land.values(row).at(-1)).toBe(5);
  });

  it("uses grouped vehicle data in clearance exports", () => {
    const row = { id: "case-1", status: "IN_CLEARANCE", clearanceResponsibility: "COMPANY", vehicles: [{ vehicle: { vin: "000123" } }, { vehicle: { vin: "000124" } }], clearance: { startedAt: new Date("2026-11-22T00:00:00Z") } };
    const values = operationalColumns.clearance.values(row);
    expect(values[1]).toBe("000123، 000124");
    expect(operationalColumns.clearance.headers[1]).toMatch(/شاسی/);
    expect(values[4]).toEqual(row.clearance.startedAt);
  });
});
