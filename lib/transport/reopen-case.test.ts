import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    shipmentCase: { findFirst: vi.fn(), update: vi.fn() },
    shipmentCaseLifecycleHistory: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});
vi.mock("@/lib/prisma", () => ({ prisma }));
import { transportService } from "./service";

describe("shipment case reopening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async callback => (callback as (client: typeof tx) => Promise<unknown>)(tx));
    tx.$queryRaw.mockResolvedValue([{ lifecycle: "CLOSED", vehicleId: "vehicle-1" }]);
    tx.shipmentCase.findFirst.mockResolvedValue(null);
    tx.shipmentCase.update.mockResolvedValue({ id: "case-1", lifecycle: "OPEN" });
  });

  it("reopens with actor and reason while preserving prior lifecycle history", async () => {
    await transportService.reopenCase("case-1", "employee-1", "اصلاح پرونده بسته‌شده");
    expect(tx.shipmentCase.update).toHaveBeenCalledWith({ where: { id: "case-1" }, data: { lifecycle: "OPEN" } });
    expect(tx.shipmentCaseLifecycleHistory.create).toHaveBeenCalledWith({ data: { shipmentCaseId: "case-1", fromLifecycle: "CLOSED", toLifecycle: "OPEN", actorId: "employee-1", reason: "اصلاح پرونده بسته‌شده" } });
  });

  it("rejects reopening when the vehicle already has another open case", async () => {
    tx.shipmentCase.findFirst.mockResolvedValue({ id: "another-case" });
    await expect(transportService.reopenCase("case-1", "employee-1", "reason")).rejects.toMatchObject({ code: "VEHICLE_ALREADY_IN_CASE" });
    expect(tx.shipmentCase.update).not.toHaveBeenCalled();
  });
});
