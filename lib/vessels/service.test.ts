import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: transaction } }));
import { prisma } from "@/lib/prisma";
import { VesselError, vesselService } from "./service";

function setup(count = 2) {
  const cases = Array.from({ length: count }, (_, index) => ({ id: `case-${index + 1}`, status: "RECEIVED_IN_DUBAI", lifecycle: "OPEN" }));
  const tx = {
    $queryRaw: vi.fn().mockResolvedValueOnce([{ id: "vessel-1" }]).mockResolvedValueOnce(cases),
    vesselShipment: {
      findUnique: vi.fn().mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "PREPARING" }),
      update: vi.fn().mockResolvedValue({}),
    },
    shipmentCase: { updateMany: vi.fn().mockResolvedValue({ count }) },
    shipmentStatusHistory: { createMany: vi.fn().mockResolvedValue({ count }) },
    vesselShipmentStatusHistory: { create: vi.fn().mockResolvedValue({}) },
    vesselShipmentCaseAssignment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  transaction.mockImplementation(async (callback: (tx: typeof tx) => Promise<unknown>) => callback(tx));
  return { tx, cases };
}

describe("vessel shipment status transaction", () => {
  beforeEach(() => vi.resetAllMocks());

  it("transitions a 56-vehicle manifest with one batch status update and one batch history insert", async () => {
    const { tx, cases } = setup(56);
    await expect(vesselService.changeStatus("vessel-1", "LOADED_ON_VESSEL", "employee-1"))
      .resolves.toMatchObject({ changed: 56, changedCaseIds: cases.map(item => item.id), skipped: [] });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.shipmentCase.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.shipmentStatusHistory.createMany).toHaveBeenCalledTimes(1);
    expect(tx.shipmentStatusHistory.createMany.mock.calls[0][0].data).toHaveLength(56);
    expect(tx.vesselShipment.update).toHaveBeenCalledWith({ where: { id: "vessel-1" }, data: { status: "LOADED_ON_VESSEL" } });
    expect(tx.vesselShipmentStatusHistory.create).toHaveBeenCalledTimes(1);
  });

  it("rejects an ineligible assigned case before changing any status", async () => {
    const { tx } = setup(1);
    tx.$queryRaw.mockReset().mockResolvedValueOnce([{ id: "vessel-1" }]).mockResolvedValueOnce([{ id: "case-1", status: "AT_SEA", lifecycle: "OPEN" }]);
    await expect(vesselService.changeStatus("vessel-1", "LOADED_ON_VESSEL", "employee-1"))
      .rejects.toMatchObject({ code: "INVALID_CASE_TRANSITION" } satisfies Partial<VesselError>);
    expect(tx.shipmentCase.updateMany).not.toHaveBeenCalled();
    expect(tx.vesselShipment.update).not.toHaveBeenCalled();
  });

  it("does not advance the vessel when a history write fails", async () => {
    const { tx } = setup(1);
    tx.shipmentStatusHistory.createMany.mockRejectedValue(new Error("history insert failed"));
    await expect(vesselService.changeStatus("vessel-1", "LOADED_ON_VESSEL", "employee-1"))
      .rejects.toThrow("history insert failed");
    expect(tx.vesselShipment.update).not.toHaveBeenCalled();
    expect(tx.vesselShipmentStatusHistory.create).not.toHaveBeenCalled();
  });

  it("marks only successfully transitioned cases as arrived", async () => {
    const { tx } = setup(1);
    tx.vesselShipment.findUnique.mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "AT_SEA" });
    tx.$queryRaw.mockReset().mockResolvedValueOnce([{ id: "vessel-1" }]).mockResolvedValueOnce([{ id: "case-1", status: "AT_SEA", lifecycle: "OPEN" }]);
    await vesselService.changeStatus("vessel-1", "ARRIVED_AT_BANDAR_LENGEH", "employee-1");
    expect(tx.vesselShipmentCaseAssignment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { vesselShipmentId: "vessel-1", shipmentCaseId: { in: ["case-1"] }, arrivedAt: null } }));
  });

  it("does not update a vessel through an invalid transition", async () => {
    const { tx } = setup(0);
    tx.vesselShipment.findUnique.mockResolvedValue({ id: "vessel-1", identifier: "VES-1", status: "PREPARING" });
    await expect(vesselService.changeStatus("vessel-1", "AT_SEA", "employee-1"))
      .rejects.toMatchObject({ code: "INVALID_TRANSITION" } satisfies Partial<VesselError>);
    expect(tx.vesselShipment.update).not.toHaveBeenCalled();
  });
});
