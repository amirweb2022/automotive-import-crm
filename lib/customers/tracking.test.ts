import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { customer: { findUnique } } }));
import { getCustomerTracking } from "./tracking";

describe("public customer tracking data", () => {
  beforeEach(() => vi.clearAllMocks());

  it("scopes by permanent token and queries all open cases without payment or status exclusions", async () => {
    findUnique.mockResolvedValue({ displayName: "Customer", relationships: [] });
    await getCustomerTracking("private-token");
    const query = findUnique.mock.calls[0][0];
    expect(query.where).toEqual({ trackingToken: "private-token" });
    expect(query.select.relationships.where).toEqual({ endedAt: null });
    expect(query.select.relationships.select.vehicle.select.shipmentCases).toMatchObject({
      where: { lifecycle: "OPEN" },
      take: 1,
      select: { parkingHistory: { orderBy: { occurredAt: "desc" }, take: 1 } },
    });
    expect(JSON.stringify(query)).not.toMatch(/cost|payment|notes|phone|nationalId/i);
  });

  it("returns an empty case list for a valid customer token instead of invalidating the link", async () => {
    findUnique.mockResolvedValue({ displayName: "Customer", relationships: [{ vehicle: { shipmentCases: [] } }] });
    await expect(getCustomerTracking("still-valid-token")).resolves.toMatchObject({ relationships: [{ vehicle: { shipmentCases: [] } }] });
  });
});
