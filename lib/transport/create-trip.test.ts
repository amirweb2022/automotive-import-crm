import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    shipmentCase: { findMany: vi.fn() },
    transportLeg: { count: vi.fn(), aggregate: vi.fn(), groupBy: vi.fn(), create: vi.fn(), createMany: vi.fn() },
    carrierTrip: { create: vi.fn(), findUnique: vi.fn() },
    carrierTripCaseAssignment: { create: vi.fn(), createManyAndReturn: vi.fn(), findMany: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService, TransportError } from "./service";

const tripInput = { carrierId: "carrier-1", destination: "Jolfa" as const, plannedDepartureAt: new Date("2026-11-25"), estimatedArrivalAt: new Date("2026-11-27"), shipmentCaseIds: ["case-1", "case-2"], notes: null };

describe("carrier trip creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray, ids?: string[]) => strings[0].includes("carriers")
      ? [{ id: "carrier-1", isActive: true, capacity: 4 }]
      : strings[0].includes("carrier_trips")
        ? [{ id: "trip-1" }]
        : (ids ?? ["case-1", "case-2"]).map(id => ({ id })));
    tx.shipmentCase.findMany.mockResolvedValue([
      { id: "case-1", _count: { vehicles: 2 } },
      { id: "case-2", _count: { vehicles: 2 } },
    ]);
    tx.transportLeg.count.mockResolvedValue(0);
    tx.transportLeg.groupBy.mockResolvedValue([]);
    tx.carrierTrip.create.mockResolvedValue({ id: "trip-1" });
    tx.carrierTripCaseAssignment.createManyAndReturn.mockImplementation(async ({ data }: { data: { shipmentCaseId: string }[] }) => data.map(row => ({ id: `assignment-${row.shipmentCaseId}`, shipmentCaseId: row.shipmentCaseId })));
    tx.carrierTripCaseAssignment.findMany.mockResolvedValue([]);
    tx.transportLeg.create.mockResolvedValue({});
    tx.transportLeg.createMany.mockResolvedValue({ count: 2 });
  });

  it("creates one trip with an assignment and road leg for each selected case", async () => {
    const result = await transportService.createTrip(tripInput, "employee-1");

    expect(result).toEqual({ id: "trip-1" });
    expect(tx.carrierTripCaseAssignment.createManyAndReturn).toHaveBeenCalledOnce();
    expect(tx.transportLeg.createMany).toHaveBeenCalledOnce();
  });

  it("counts every vehicle in grouped cases against carrier capacity", async () => {
    tx.shipmentCase.findMany.mockResolvedValue([
      { id: "case-1", _count: { vehicles: 3 } },
      { id: "case-2", _count: { vehicles: 2 } },
    ]);

    await expect(transportService.createTrip(tripInput, "employee-1"))
      .rejects.toMatchObject<Partial<TransportError>>({ code: "CAPACITY_EXCEEDED" });
    expect(tx.carrierTrip.create).not.toHaveBeenCalled();
  });

  it("counts existing and newly added grouped cases against carrier capacity", async () => {
    tx.carrierTrip.findUnique.mockResolvedValue({ actualDepartureAt: null, carrier: { isActive: true, capacity: 4 } });
    tx.shipmentCase.findMany.mockResolvedValue([{ id: "case-2", _count: { vehicles: 3 } }]);
    tx.carrierTripCaseAssignment.findMany.mockResolvedValue([{ shipmentCase: { _count: { vehicles: 2 } } }]);

    await expect(transportService.assignTrip("trip-1", ["case-2"], "employee-1"))
      .rejects.toMatchObject<Partial<TransportError>>({ code: "CAPACITY_EXCEEDED" });
    expect(tx.carrierTripCaseAssignment.createManyAndReturn).not.toHaveBeenCalled();
  });
});
