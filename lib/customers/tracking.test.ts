import { beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));
import { getCustomerTracking } from "./tracking";

describe("public customer tracking data", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the permanent token and returns only public tracking fields", async () => {
    query.mockResolvedValue({ rows: [{ displayName: "Customer", relationships: [] }] });
    await expect(getCustomerTracking("permanent-token")).resolves.toEqual({ displayName: "Customer", relationships: [] });
    expect(query.mock.calls[0][0]).toContain("c.tracking_token = $1");
    expect(query.mock.calls[0][1]).toEqual(["permanent-token"]);
    expect(query.mock.calls[0][0]).not.toMatch(/phone|national_id|costs|payments|notes/i);
  });

  it("preserves valid permanent links with no active relationships", async () => {
    query.mockResolvedValue({ rows: [{ displayName: "Customer", relationships: [] }] });
    await expect(getCustomerTracking("still-valid-token")).resolves.toMatchObject({ relationships: [] });
  });

  it("selects the stored chassis string as a public vehicle field", async () => {
    query.mockResolvedValue({ rows: [{ displayName: "Customer", relationships: [{ vehicle: { identifier: "VEH-1", vin: "00Ab-123", manufacturer: null, model: null, modelYear: null, shipmentCases: [] } }] }] });
    const result = await getCustomerTracking("permanent-token");
    expect(query.mock.calls[0][0]).toContain("'vin', v.vin");
    expect(result?.relationships[0].vehicle.vin).toBe("00Ab-123");
    expect(query.mock.calls[0][0]).not.toContain("'id', v.id");
  });
});
