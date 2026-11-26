import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    shipmentCase: { create: vi.fn(), findUniqueOrThrow: vi.fn() },
    shipmentCaseVehicle: { findMany: vi.fn(), createMany: vi.fn() },
    shipmentStatusHistory: { create: vi.fn() },
    clearanceResponsibilityHistory: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService, TransportError } from "./service";

const input = { vehicleIds: ["vehicle-2", "vehicle-1"], estimatedArrivalAt: null, clearanceResponsibility: null, notes: null };

describe("shipment case creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockResolvedValue([{ id: "vehicle-1" }, { id: "vehicle-2" }]);
    tx.shipmentCaseVehicle.findMany.mockResolvedValue([]);
    tx.shipmentCase.create.mockResolvedValue({ id: "case-1", status: "RECEIVED_IN_DUBAI" });
    tx.shipmentCase.findUniqueOrThrow.mockResolvedValue({ id: "case-1", vehicles: [{ vehicleId: "vehicle-1" }, { vehicleId: "vehicle-2" }] });
  });

  it("creates one case and all selected vehicle memberships in one transaction", async () => {
    const result = await transportService.createCase(input, "employee-1");
    expect(result).toMatchObject({ id: "case-1", vehicles: [{ vehicleId: "vehicle-1" }, { vehicleId: "vehicle-2" }] });
    expect(tx.shipmentCase.create).toHaveBeenCalledOnce();
    expect(tx.shipmentCaseVehicle.createMany).toHaveBeenCalledWith({ data: [
      { shipmentCaseId: "case-1", vehicleId: "vehicle-1", actorId: "employee-1" },
      { shipmentCaseId: "case-1", vehicleId: "vehicle-2", actorId: "employee-1" },
    ] });
    expect(tx.shipmentStatusHistory.create).toHaveBeenCalledOnce();
  });

  it("rejects the whole creation if any selected vehicle already has an open case", async () => {
    tx.shipmentCaseVehicle.findMany.mockResolvedValue([{ vehicleId: "vehicle-2" }]);
    await expect(transportService.createCase(input, "employee-1")).rejects.toMatchObject<Partial<TransportError>>({ code: "VEHICLE_ALREADY_IN_CASE" });
    expect(tx.shipmentCase.create).not.toHaveBeenCalled();
    expect(tx.shipmentCaseVehicle.createMany).not.toHaveBeenCalled();
  });

  it("rejects the whole creation if any selected vehicle no longer exists", async () => {
    tx.$queryRaw.mockResolvedValue([{ id: "vehicle-1" }]);
    await expect(transportService.createCase(input, "employee-1")).rejects.toMatchObject<Partial<TransportError>>({ code: "VEHICLE_NOT_FOUND" });
    expect(tx.shipmentCase.create).not.toHaveBeenCalled();
  });
});
