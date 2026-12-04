import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    clearanceProcess: { findFirst: vi.fn() },
    documentHandover: { findUnique: vi.fn(), create: vi.fn() },
    shipmentCase: { update: vi.fn() },
    shipmentCaseLifecycleHistory: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService } from "./service";

describe("atomic handover and case closure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockResolvedValue([{ lifecycle: "OPEN", status: "ARRIVED_BEHIND_FENCE", clearanceResponsibility: "CUSTOMER" }]);
    tx.documentHandover.findUnique.mockResolvedValue(null);
    tx.documentHandover.create.mockResolvedValue({ id: "handover-1" });
    tx.shipmentCase.update.mockResolvedValue({ id: "case-1", lifecycle: "CLOSED" });
  });

  it("records handover first and closes only when explicitly requested", async () => {
    await transportService.recordHandover("case-1", { recipientName: "Recipient", handedOverAt: new Date("2026-12-01"), closeCase: true, closureReason: "Documents delivered" }, "employee-1");

    expect(tx.documentHandover.create).toHaveBeenCalledWith({ data: expect.objectContaining({ shipmentCaseId: "case-1", recipientName: "Recipient", createdById: "employee-1" }) });
    expect(tx.documentHandover.create.mock.calls[0][0].data).not.toHaveProperty("closeCase");
    expect(tx.shipmentCase.update).toHaveBeenCalledWith({ where: { id: "case-1" }, data: expect.objectContaining({ lifecycle: "CLOSED", closedById: "employee-1", closureReason: "Documents delivered" }) });
    expect(tx.shipmentCaseLifecycleHistory.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromLifecycle: "OPEN", toLifecycle: "CLOSED", actorId: "employee-1" }) });
  });

  it("leaves the case open when closure is not selected", async () => {
    await transportService.recordHandover("case-1", { recipientName: "Recipient", handedOverAt: new Date("2026-12-01") }, "employee-1");
    expect(tx.documentHandover.create).toHaveBeenCalledOnce();
    expect(tx.shipmentCase.update).not.toHaveBeenCalled();
  });

  it("rejects a handover before arrival without writing either record", async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ lifecycle: "OPEN", status: "WAITING_FOR_CARRIER", clearanceResponsibility: "CUSTOMER" }]);
    await expect(transportService.recordHandover("case-1", { recipientName: "Recipient", handedOverAt: new Date("2026-12-01"), closeCase: true }, "employee-1"))
      .rejects.toMatchObject({ code: "NOT_ARRIVED" });
    expect(tx.documentHandover.create).not.toHaveBeenCalled();
    expect(tx.shipmentCase.update).not.toHaveBeenCalled();
  });
});
