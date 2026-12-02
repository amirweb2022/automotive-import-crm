import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    shipmentCase: { create: vi.fn(), findFirst: vi.fn(), findUniqueOrThrow: vi.fn() },
    vehicle: { findMany: vi.fn() },
    shipmentStatusHistory: { create: vi.fn() },
    clearanceResponsibilityHistory: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService, TransportError } from "./service";

const input = { vehicleId: "vehicle-1", estimatedArrivalAt: null, clearanceResponsibility: null, notes: null };

describe("shipment case creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockResolvedValue([{ id: "vehicle-1" }]);
    tx.shipmentCase.findUniqueOrThrow.mockResolvedValue({ id: "case-1", vehicle: { id: "vehicle-1" } });
    tx.shipmentCase.create.mockResolvedValue({ id: "case-1", status: "RECEIVED_IN_DUBAI" });
  });

  it("creates a case for exactly one vehicle and writes its initial status atomically", async () => {
    const result = await transportService.createCase(input, "employee-1");
    expect(result).toMatchObject({ id: "case-1", vehicle: { id: "vehicle-1" } });
    expect(tx.shipmentCase.create).toHaveBeenCalledOnce();
    expect(tx.shipmentCase.create.mock.calls[0][0].data).toMatchObject({ vehicleId: "vehicle-1", vehicleAssignedById: "employee-1" });
    expect(tx.shipmentStatusHistory.create).toHaveBeenCalledOnce();
  });

  it("rejects creation if the vehicle already has an open case", async () => {
    tx.$queryRaw.mockResolvedValue([{ id: "vehicle-1" }]);
    tx.shipmentCase.findFirst.mockResolvedValue({ id: "old-case" });
    await expect(transportService.createCase(input, "employee-1")).rejects.toMatchObject<Partial<TransportError>>({ code: "VEHICLE_ALREADY_IN_CASE" });
    expect(tx.shipmentCase.create).not.toHaveBeenCalled();
  });

  it("rejects the whole creation if any selected vehicle no longer exists", async () => {
    tx.$queryRaw.mockResolvedValue([]);
    await expect(transportService.createCase(input, "employee-1")).rejects.toMatchObject<Partial<TransportError>>({ code: "VEHICLE_NOT_FOUND" });
    expect(tx.shipmentCase.create).not.toHaveBeenCalled();
  });
});
