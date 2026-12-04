import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: transaction } }));
import { prisma } from "@/lib/prisma";
import { VesselError, vesselService } from "./service";

function setup(assignments = [{ shipmentCaseId: "case-1" }, { shipmentCaseId: "case-2" }]) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: "vessel-1" }]),
    vesselShipment: {
      findUnique: vi.fn().mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "PREPARING", assignments }),
      update: vi.fn().mockResolvedValue({}),
    },
    shipmentCase: {
      findUnique: vi.fn().mockImplementation(({ where }: { where: { id: string } }) => Promise.resolve({ status: where.id === "case-2" ? "AT_SEA" : "RECEIVED_IN_DUBAI", lifecycle: "OPEN" })),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    shipmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    vesselShipmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    vesselShipmentCaseAssignment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback(tx));
  return tx;
}

describe("vessel shipment status transaction", () => {
  beforeEach(() => vi.resetAllMocks());

  it("updates eligible cases and histories with the vessel in one transaction", async () => {
    const tx = setup();
    await expect(vesselService.changeStatus("vessel-1", "LOADED_ON_VESSEL", "employee-1"))
      .resolves.toMatchObject({ changed: 1, changedCaseIds: ["case-1"], skipped: ["case-2"] });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.vesselShipment.update).toHaveBeenCalledWith({ where: { id: "vessel-1" }, data: { status: "LOADED_ON_VESSEL" } });
    expect(tx.shipmentStatusHistory.create).toHaveBeenCalledTimes(1);
    expect(tx.vesselShipmentStatusHistory.create).toHaveBeenCalledTimes(1);
  });

  it("marks only successfully transitioned cases as arrived", async () => {
    const tx = setup([{ shipmentCaseId: "case-1" }]);
    tx.vesselShipment.findUnique.mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "AT_SEA", assignments: [{ shipmentCaseId: "case-1" }] });
    tx.shipmentCase.findUnique.mockResolvedValue({ status: "AT_SEA", lifecycle: "OPEN" });
    await vesselService.changeStatus("vessel-1", "ARRIVED_AT_BANDAR_LENGEH", "employee-1");
    expect(tx.vesselShipmentCaseAssignment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { vesselShipmentId: "vessel-1", shipmentCaseId: { in: ["case-1"] }, arrivedAt: null } }));
  });

  it("does not update a vessel through a skipped or invalid transition", async () => {
    const tx = setup();
    tx.vesselShipment.findUnique.mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "PREPARING", assignments: [] });
    await expect(vesselService.changeStatus("vessel-1", "AT_SEA", "employee-1")).rejects.toMatchObject({ code: "INVALID_TRANSITION" } satisfies Partial<VesselError>);
    expect(tx.vesselShipment.update).not.toHaveBeenCalled();
  });
});
