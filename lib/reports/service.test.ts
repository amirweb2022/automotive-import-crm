import { beforeEach, describe, expect, it, vi } from "vitest";

const prisma = vi.hoisted(() => ({
  vehicle: { count: vi.fn() },
  shipmentCase: { count: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() },
  seaVoyage: { count: vi.fn(), findMany: vi.fn() },
  carrierTrip: { count: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma }));

import { appendAlertRows, reportsService } from "./service";
import { reportQuerySchema } from "./validation";

describe("reportsService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.vehicle.count.mockResolvedValue(0);
    prisma.shipmentCase.count.mockResolvedValue(0);
    prisma.shipmentCase.groupBy.mockResolvedValue([]);
    prisma.shipmentCase.findMany.mockResolvedValue([]);
  });

  it("counts cases and vehicles separately and returns an empty distribution safely", async () => {
    prisma.vehicle.count.mockResolvedValue(3);
    prisma.shipmentCase.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const result = await reportsService.getOverview(reportQuerySchema.parse({}), new Date("2026-11-22T00:00:00Z"));
    expect(result.metrics.vehicleCount).toBe(3);
    expect(result.metrics.caseCount).toBe(2);
    expect(result.distribution).toEqual([]);
    expect(result.overdue).toEqual([]);
  });

  it("paginates transportation results and excludes removed assignments", async () => {
    prisma.seaVoyage.count.mockResolvedValue(0);
    prisma.seaVoyage.findMany.mockResolvedValue([]);
    const result = await reportsService.getSea(reportQuerySchema.parse({ report: "sea" }));
    expect(result.pagination).toMatchObject({ page: 1, pageSize: 25, hasMore: false, nextPage: null });
    expect(prisma.seaVoyage.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: expect.objectContaining({ assignments: expect.objectContaining({ where: { removedAt: null } }) }) }));
  });

  it("returns a global arrival exception count while paging rows and uses the active stage assignment ETA", async () => {
    prisma.shipmentCase.findMany.mockResolvedValueOnce([
      { id: "sea-case", status: "AT_SEA", estimatedArrivalAt: null, seaAssignments: [{ voyage: { estimatedArrivalAt: new Date("2026-11-01T00:00:00Z"), actualArrivalAt: null } }], roadAssignments: [] },
      { id: "land-case", status: "IN_TRANSIT_TO_DESTINATION", estimatedArrivalAt: null, seaAssignments: [], roadAssignments: [{ trip: { estimatedArrivalAt: new Date("2026-11-02T00:00:00Z"), actualArrivalAt: null } }] },
    ]);
    const result = await reportsService.getOverview(reportQuerySchema.parse({ pageSize: 1 }), new Date("2026-11-22T00:00:00Z"));
    expect(result.overdueCount).toBe(2);
    expect(result.overdue).toHaveLength(1);
    expect(result.overduePagination).toMatchObject({ hasMore: true, nextCursor: "sea-case" });
    expect(prisma.shipmentCase.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ OR: expect.any(Array) }),
      select: expect.objectContaining({
        seaAssignments: expect.objectContaining({ where: { removedAt: null } }),
        roadAssignments: expect.objectContaining({ where: { removedAt: null } }),
      }),
      take: 100,
    }));
  });

  it("counts and paginates emitted delay alerts, excluding eligible cases with no alert", async () => {
    prisma.shipmentCase.findMany.mockResolvedValueOnce([
      { id: "alert-case", status: "WAITING_FOR_CARRIER", vehicles: [{ vehicle: { vin: "VIN-1", manufacturer: "A", model: "B" } }], statusHistory: [{ toStatus: "WAITING_FOR_CARRIER", occurredAt: new Date("2026-11-10T00:00:00Z"), actor: { fullName: "Staff" } }], clearanceProcess: null, seaAssignments: [], roadAssignments: [] },
      { id: "no-alert-case", status: "AT_SEA", vehicles: [{ vehicle: { vin: "VIN-2", manufacturer: "A", model: "B" } }], statusHistory: [], clearanceProcess: null, seaAssignments: [], roadAssignments: [] },
    ]);
    const result = await reportsService.getDelays(reportQuerySchema.parse({ report: "delays", pageSize: 1 }), new Date("2026-11-22T00:00:00Z"));
    expect(result.items).toHaveLength(1);
    expect(result.pagination).toMatchObject({ total: 1, totalPages: 1, hasMore: false });
    expect(result.paginationUnit).toBe("alerts");
  });

  it("counts multiple alert rows from one case as separate pagination rows", () => {
    const page: Array<{ caseId: string; alert: string }> = [];
    const firstBatch = [{ caseId: "same-case", alert: "stage" }, { caseId: "same-case", alert: "arrival" }];
    const secondBatch = [{ caseId: "next-case", alert: "clearance" }];
    let total = appendAlertRows(page, firstBatch, 0, 0, 2);
    total = appendAlertRows(page, secondBatch, total, 0, 2);
    expect(page).toEqual(firstBatch);
    expect(total).toBe(3);
  });

  it("scans large stage populations using stable bounded case batches", async () => {
    const firstBatch = Array.from({ length: 100 }, (_, index) => ({ id: `case-${String(index).padStart(3, "0")}`, status: "AT_SEA", statusHistory: [] }));
    const finalBatch = [{ id: "case-100", status: "AT_SEA", statusHistory: [] }];
    prisma.shipmentCase.count.mockResolvedValue(101);
    prisma.shipmentCase.findMany.mockImplementation(async (args: { take: number; cursor?: { id: string } }) => {
      if (args.take === 25) return [];
      if (args.cursor) return finalBatch;
      return firstBatch;
    });
    await reportsService.getStages(reportQuerySchema.parse({ report: "stages" }), new Date("2026-11-22T00:00:00Z"));
    expect(prisma.shipmentCase.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 100, orderBy: { id: "asc" } }));
    expect(prisma.shipmentCase.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 100, cursor: { id: "case-099" }, skip: 1 }));
  });
});
