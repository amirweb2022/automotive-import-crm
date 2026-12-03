import { beforeEach, describe, expect, it, vi } from "vitest";
import { manualStatusTransitionSchema } from "./validation";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    shipmentCase: { findMany: vi.fn(), updateMany: vi.fn() },
    shipmentStatusHistory: { createManyAndReturn: vi.fn() },
    smsTemplate: { findFirst: vi.fn() },
    smsEvent: { createMany: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});
vi.mock("@/lib/prisma", () => ({ prisma }));
import { transportService } from "./service";

describe("manual shipment status input", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx));
    tx.$queryRaw.mockResolvedValue([{ id: "case-1", status: "LOADED_ON_VESSEL", lifecycle: "OPEN", clearanceResponsibility: null }]);
    tx.shipmentCase.findMany.mockResolvedValue([{ id: "case-1", vehicle: { id: "vehicle-1", vin: "001234", customerRelationships: [{ customer: { id: "customer-1", displayName: "Customer", phone: "+989121234567" } }] } }]);
    tx.shipmentCase.updateMany.mockResolvedValue({ count: 1 });
    tx.shipmentStatusHistory.createManyAndReturn.mockResolvedValue([{ id: "history-1", shipmentCaseId: "case-1", occurredAt: new Date("2026-12-02T10:00:00Z") }]);
    tx.smsTemplate.findFirst.mockResolvedValue({ body: "وضعیت: {{shipmentStatus}}", version: 2 });
    tx.smsEvent.createMany.mockResolvedValue({ count: 1 });
  });

  it("accepts transport milestones and rejects clearance statuses", () => {
    expect(manualStatusTransitionSchema.safeParse({ status: "AT_SEA" }).success).toBe(true);
    expect(manualStatusTransitionSchema.safeParse({ status: "IN_CLEARANCE" }).success).toBe(false);
    expect(manualStatusTransitionSchema.safeParse({ status: "CLEARED" }).success).toBe(false);
  });

  it("updates a case without transport assignments and atomically records its actor, history, and Persian SMS event", async () => {
    await transportService.transition("case-1", "AT_SEA", "employee-1", "تغییر وضعیت دستی");

    expect(tx.shipmentCase.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "AT_SEA" } }));
    expect(tx.shipmentStatusHistory.createManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
      data: [{ shipmentCaseId: "case-1", fromStatus: "LOADED_ON_VESSEL", toStatus: "AT_SEA", actorId: "employee-1", reason: "تغییر وضعیت دستی" }],
    }));
    expect(tx.smsEvent.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({ statusHistoryId: "history-1", renderedMessage: "وضعیت: در مسیر دریایی", idempotencyKey: "history-1:AT_SEA:vehicle-1" })],
    }));
  });
});
