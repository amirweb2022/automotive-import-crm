import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    vehicle: { findUnique: vi.fn() },
    costCategory: { findUnique: vi.fn() },
    vehicleCost: { findUnique: vi.fn(), create: vi.fn() },
    costHistory: { create: vi.fn() },
    costPayment: { create: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { Prisma } from "@/generated/prisma/client";
import { costService } from "./service";

const input = {
  categoryId: "category-1", description: "Port fees", amount: "100.00", currency: "USD",
  incurredAt: new Date("2026-12-01T00:00:00.000Z"), notes: null, creationIdempotencyKey: "cost-create-operation-1",
  initialPayment: { amount: "25.00", paidAt: new Date("2026-12-01T00:00:00.000Z"), reference: null, notes: null, idempotencyKey: "first-payment-operation-1" },
};

describe("cost creation with optional initial payment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    tx.vehicle.findUnique.mockResolvedValue({ id: "vehicle-1" });
    tx.costCategory.findUnique.mockResolvedValue({ id: "category-1", isActive: true });
    tx.$queryRaw.mockResolvedValue([{ value: 1n }]);
    tx.vehicleCost.findUnique.mockResolvedValue(null);
    tx.vehicleCost.create.mockResolvedValue({ id: "cost-1", vehicleId: "vehicle-1" });
    tx.costHistory.create.mockResolvedValue({ id: "history-1" });
    tx.costPayment.create.mockResolvedValue({ id: "payment-1" });
  });

  it("writes the cost, creation history, and initial immutable payment atomically", async () => {
    await expect(costService.create("vehicle-1", input, "employee-1"))
      .resolves.toMatchObject({ cost: { id: "cost-1" }, replayed: false });
    expect(tx.vehicleCost.create).toHaveBeenCalledOnce();
    expect(tx.costHistory.create).toHaveBeenCalledOnce();
    expect(tx.costPayment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ vehicleCostId: "cost-1", amount: new Prisma.Decimal("25.00"), idempotencyKey: "first-payment-operation-1", createdById: "employee-1" }) });
  });

  it("rejects an initial overpayment before creating any cost record", async () => {
    await expect(costService.create("vehicle-1", { ...input, initialPayment: { ...input.initialPayment, amount: "100.01" } }, "employee-1"))
      .rejects.toMatchObject({ code: "OVERPAYMENT" });
    expect(tx.vehicleCost.create).not.toHaveBeenCalled();
    expect(tx.costPayment.create).not.toHaveBeenCalled();
  });

  it("returns the original cost on an identical retried create request", async () => {
    const created = await costService.create("vehicle-1", input, "employee-1");
    const createData = tx.vehicleCost.create.mock.calls[0][0].data;
    tx.vehicleCost.findUnique.mockResolvedValue({ ...created.cost, creationPayloadHash: createData.creationPayloadHash });

    await expect(costService.create("vehicle-1", input, "employee-1"))
      .resolves.toMatchObject({ cost: { id: "cost-1" }, replayed: true });
    expect(tx.vehicleCost.create).toHaveBeenCalledOnce();
    expect(tx.costHistory.create).toHaveBeenCalledOnce();
    expect(tx.costPayment.create).toHaveBeenCalledOnce();
  });
});
