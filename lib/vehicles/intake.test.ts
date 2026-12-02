import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx, createCustomerWithin } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]),
    vehicle: { create: vi.fn() },
    customer: { findUnique: vi.fn() },
    vehicleCustomerRelationship: { create: vi.fn() },
    shipmentCase: { create: vi.fn() },
    shipmentStatusHistory: { create: vi.fn() },
    clearanceResponsibilityHistory: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() }, createCustomerWithin: vi.fn() };
});

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/customers/service", () => ({ customerService: { createWithin: createCustomerWithin } }));

import { vehicleService } from "./service";

const base = { chassisSuffix: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2024, exteriorColor: null, notes: null };

describe("atomic vehicle intake", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.vehicle.create.mockResolvedValue({ id: "vehicle-1", vin: "004352" });
    tx.customer.findUnique.mockResolvedValue({ id: "customer-existing" });
    tx.vehicleCustomerRelationship.create.mockResolvedValue({ id: "relationship-1" });
    tx.shipmentCase.create.mockResolvedValue({ id: "case-1" });
    createCustomerWithin.mockResolvedValue({ id: "customer-new" });
  });

  it("creates a vehicle, inline service customer relationship, and optional case in one transaction", async () => {
    const result = await vehicleService.createIntake({
      ...base,
      newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "+989121234567", alternatePhone: null, nationalId: null, notes: null },
      createShipmentCase: true,
      estimatedArrivalAt: new Date("2026-12-10T00:00:00.000Z"),
      clearanceResponsibility: "CUSTOMER",
      caseNotes: null,
    }, "employee-1");

    expect(result).toMatchObject({ id: "vehicle-1", shipmentCaseId: "case-1" });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(createCustomerWithin).toHaveBeenCalledOnce();
    expect(tx.vehicleCustomerRelationship.create).toHaveBeenCalledWith({ data: { vehicleId: "vehicle-1", customerId: "customer-new", createdById: "employee-1" } });
    expect(tx.shipmentCase.create).toHaveBeenCalledWith({ data: expect.objectContaining({ vehicleId: "vehicle-1", vehicleAssignedById: "employee-1", identifier: "SHP-000001" }) });
    expect(tx.shipmentStatusHistory.create).toHaveBeenCalledOnce();
    expect(tx.clearanceResponsibilityHistory.create).toHaveBeenCalledOnce();
  });

  it("leaves vehicle, assignment, and case writes untouched when inline customer creation fails", async () => {
    createCustomerWithin.mockRejectedValueOnce(new Error("duplicate customer"));
    await expect(vehicleService.createIntake({ ...base, newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "+989121234567" }, createShipmentCase: false }, "employee-1"))
      .rejects.toThrow("duplicate customer");
    expect(tx.vehicle.create).not.toHaveBeenCalled();
    expect(tx.vehicleCustomerRelationship.create).not.toHaveBeenCalled();
    expect(tx.shipmentCase.create).not.toHaveBeenCalled();
  });
});
