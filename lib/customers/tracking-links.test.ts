import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, count } = vi.hoisted(() => ({ findMany: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { customer: { findMany, count } } }));

import { trackingLinksService } from "./tracking-links";

describe("tracking links customer search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
  });

  it("filters to current assignments with an open shipment case in the database", async () => {
    await trackingLinksService.search("", 1, 10);

    const where = findMany.mock.calls[0][0].where;
    expect(where.relationships).toEqual({
      some: {
        endedAt: null,
        vehicle: { shipmentCases: { some: { lifecycle: "OPEN" } } },
      },
    });
    expect(findMany.mock.calls[0][0]).toMatchObject({ skip: 0, take: 10 });
    expect(count).toHaveBeenCalledWith({ where });
  });

  it("searches by name and normalized phone digits and returns the filtered total", async () => {
    count.mockResolvedValue(2);
    await trackingLinksService.search("۰۹۱۲-۳۴۵", 1, 10);

    const { where } = findMany.mock.calls[0][0];
    expect(where.OR).toEqual(expect.arrayContaining([
      { displayName: { contains: "۰۹۱۲-۳۴۵", mode: "insensitive" } },
      { phone: { contains: "0912345" } },
      { phone: { contains: "+98912345" } },
    ]));
    expect(count).toHaveBeenCalledWith({ where });
  });

  it("uses stable server-side pagination and counts after search filtering", async () => {
    count.mockResolvedValue(23);
    const result = await trackingLinksService.search("مریم", 3, 10);

    expect(findMany.mock.calls[0][0]).toMatchObject({ skip: 20, take: 10, orderBy: [{ createdAt: "desc" }, { id: "asc" }] });
    expect(result).toMatchObject({ total: 23, page: 3, pageSize: 10, totalPages: 3 });
  });

  it("keeps the customer token read-only while returning each qualifying customer once", async () => {
    findMany.mockResolvedValue([{ id: "customer-1", displayName: "Customer", trackingToken: "permanent-token" }]);
    const result = await trackingLinksService.search("", 1, 10);

    expect(result.items).toEqual([{ id: "customer-1", displayName: "Customer", trackingToken: "permanent-token" }]);
    expect(findMany.mock.calls[0][0].select).toMatchObject({ trackingToken: true });
    expect(findMany.mock.calls[0][0]).not.toHaveProperty("data");
    expect(findMany.mock.calls[0][0]).not.toHaveProperty("update");
  });

  it("returns the same permanent token when a customer becomes eligible again after case closure", async () => {
    const customer = { id: "customer-1", displayName: "Customer", trackingToken: "permanent-token" };
    findMany.mockResolvedValueOnce([customer]).mockResolvedValueOnce([]).mockResolvedValueOnce([customer]);

    const visibleBeforeClosure = await trackingLinksService.search("", 1, 10);
    const hiddenAfterLastCaseCloses = await trackingLinksService.search("", 1, 10);
    const visibleAfterReopening = await trackingLinksService.search("", 1, 10);

    expect(visibleBeforeClosure.items).toHaveLength(1);
    expect(hiddenAfterLastCaseCloses.items).toHaveLength(0);
    expect(visibleAfterReopening.items).toEqual([customer]);
    expect(visibleAfterReopening.items[0].trackingToken).toBe(visibleBeforeClosure.items[0].trackingToken);
  });
});

