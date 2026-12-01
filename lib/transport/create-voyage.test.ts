import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    seaVoyage: { create: vi.fn() },
    shipmentCase: { findMany: vi.fn() },
    transportLeg: { count: vi.fn(), groupBy: vi.fn(), createMany: vi.fn() },
    seaVoyageCaseAssignment: { createManyAndReturn: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService } from "./service";

const voyage = { vesselName: "Ocean Star", estimatedDepartureAt: new Date("2026-12-02"), actualDepartureAt: null, estimatedArrivalAt: new Date("2026-12-05"), actualArrivalAt: null, notes: null };

describe("voyage creation with an optional case manifest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) => strings[0].includes("identifier_counters") ? [{ value: 1n }] : [{ id: "case-1" }, { id: "case-2" }]);
    tx.seaVoyage.create.mockResolvedValue({ id: "voyage-1" });
    tx.shipmentCase.findMany.mockResolvedValue([{ id: "case-1" }, { id: "case-2" }]);
    tx.transportLeg.count.mockResolvedValue(0);
    tx.transportLeg.groupBy.mockResolvedValue([]);
    tx.seaVoyageCaseAssignment.createManyAndReturn.mockImplementation(async ({ data }: { data: { shipmentCaseId: string }[] }) => data.map(row => ({ id: `assignment-${row.shipmentCaseId}`, shipmentCaseId: row.shipmentCaseId })));
    tx.transportLeg.createMany.mockResolvedValue({ count: 2 });
  });

  it("creates the voyage and selected manifest links in the same transaction", async () => {
    await expect(transportService.createVoyage({ ...voyage, shipmentCaseIds: ["case-1", "case-2"] }, "employee-1"))
      .resolves.toMatchObject({ id: "voyage-1" });
    expect(tx.seaVoyage.create).toHaveBeenCalledOnce();
    expect(tx.seaVoyageCaseAssignment.createManyAndReturn).toHaveBeenCalledOnce();
    expect(tx.transportLeg.createMany).toHaveBeenCalledOnce();
    expect(tx.transportLeg.createMany.mock.calls[0][0].data).toHaveLength(2);
  });

  it("supports creating a voyage without a manifest", async () => {
    await transportService.createVoyage(voyage);
    expect(tx.seaVoyage.create).toHaveBeenCalledOnce();
    expect(tx.seaVoyageCaseAssignment.createManyAndReturn).not.toHaveBeenCalled();
  });
});
