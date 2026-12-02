import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    seaVoyageCaseAssignment: { findMany: vi.fn() },
    shipmentCase: { findMany: vi.fn(), updateMany: vi.fn() },
    shipmentStatusHistory: { createManyAndReturn: vi.fn() },
    smsTemplate: { findFirst: vi.fn() },
    smsEvent: { createMany: vi.fn() },
  };
  return { tx, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { transportService } from "./service";

const eventDate = new Date("2026-12-01T10:00:00.000Z");

describe("batch vessel transitions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx));
    let loaded = false;
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) => strings[0].includes("sea_voyages")
      ? [{ actualDepartureAt: null, actualArrivalAt: null }]
      : ["case-1", "case-2"].map(id => ({ id, status: loaded ? "LOADED_ON_VESSEL" : "RECEIVED_IN_DUBAI", lifecycle: "OPEN", clearanceResponsibility: null })));
    tx.seaVoyageCaseAssignment.findMany.mockResolvedValue([
      { id: "assignment-1", shipmentCaseId: "case-1" },
      { id: "assignment-2", shipmentCaseId: "case-2" },
    ]);
    tx.shipmentCase.findMany.mockResolvedValue([
      { id: "case-1", vehicle: { id: "vehicle-1", vin: "123456", customerRelationships: [{ customer: { id: "customer-1", displayName: "Customer One", phone: "+989121234567" } }] } },
      { id: "case-2", vehicle: { id: "vehicle-2", vin: "654321", customerRelationships: [] } },
    ]);
    tx.shipmentCase.updateMany.mockImplementation(async () => { loaded = true; return { count: 2 }; });
    tx.shipmentStatusHistory.createManyAndReturn.mockImplementation(async ({ data }: { data: { shipmentCaseId: string }[] }) => data.map((row, index) => ({ id: `history-${index + 1}`, shipmentCaseId: row.shipmentCaseId, occurredAt: eventDate })));
    tx.smsTemplate.findFirst.mockResolvedValue({ body: "{{customerName}} {{vehicleIdentifier}} {{shipmentStatus}} {{eventDate}}", version: 4 });
    tx.smsEvent.createMany.mockResolvedValue({ count: 2 });
  });

  it("loads the complete manifest with one lock, template lookup, history batch, and SMS batch", async () => {
    await expect(transportService.recordVoyageLoading("voyage-1", "employee-1"))
      .resolves.toEqual({ loadedCount: 2 });

    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.shipmentCase.findMany).toHaveBeenCalledOnce();
    expect(tx.smsTemplate.findFirst).toHaveBeenCalledOnce();
    expect(tx.shipmentCase.updateMany).toHaveBeenCalledOnce();
    expect(tx.shipmentStatusHistory.createManyAndReturn).toHaveBeenCalledOnce();
    expect(tx.shipmentStatusHistory.createManyAndReturn.mock.calls[0][0].data).toHaveLength(2);
    expect(tx.smsEvent.createMany).toHaveBeenCalledOnce();
    expect(tx.smsEvent.createMany.mock.calls[0][0].data).toHaveLength(2);
    expect(tx.smsEvent.createMany.mock.calls[0][0].data).toEqual(expect.arrayContaining([
      expect.objectContaining({ idempotencyKey: "history-1:LOADED_ON_VESSEL:vehicle-1", status: "PENDING", templateVersion: 4, renderedMessage: expect.stringContaining("بارگیری روی شناور") }),
      expect.objectContaining({ idempotencyKey: "history-2:LOADED_ON_VESSEL:vehicle-2", status: "SKIPPED", skipReason: "NO_ACTIVE_CUSTOMER" }),
    ]));
  });

  it("rejects a replay after commit without creating duplicate history or SMS events", async () => {
    await transportService.recordVoyageLoading("voyage-1", "employee-1");
    await expect(transportService.recordVoyageLoading("voyage-1", "employee-1"))
      .rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    expect(tx.shipmentStatusHistory.createManyAndReturn).toHaveBeenCalledOnce();
    expect(tx.smsEvent.createMany).toHaveBeenCalledOnce();
  });

  it("records invalid recipients and missing templates as skipped events", async () => {
    tx.shipmentCase.findMany.mockResolvedValue([
      { id: "case-1", vehicle: { id: "vehicle-1", vin: "123456", customerRelationships: [{ customer: { id: "customer-1", displayName: "Customer One", phone: "not-a-phone" } }] } },
      { id: "case-2", vehicle: { id: "vehicle-2", vin: "654321", customerRelationships: [{ customer: { id: "customer-2", displayName: "Customer Two", phone: "+989121234567" } }] } },
    ]);
    tx.smsTemplate.findFirst.mockResolvedValue(null);

    await transportService.recordVoyageLoading("voyage-1", "employee-1");

    expect(tx.smsTemplate.findFirst).toHaveBeenCalledOnce();
    expect(tx.smsEvent.createMany.mock.calls[0][0].data).toEqual(expect.arrayContaining([
      expect.objectContaining({ status: "SKIPPED", skipReason: "INVALID_MOBILE_NUMBER" }),
      expect.objectContaining({ status: "SKIPPED", skipReason: "NO_ACTIVE_TEMPLATE" }),
    ]));
  });

  it("does not send a legacy template containing an internal English status value", async () => {
    tx.smsTemplate.findFirst.mockResolvedValue({ body: "Your status is AT_SEA", version: 2 });
    await transportService.recordVoyageLoading("voyage-1", "employee-1");
    const events = tx.smsEvent.createMany.mock.calls[0][0].data;
    expect(events[0]).toMatchObject({ status: "SKIPPED", skipReason: "INVALID_TEMPLATE" });
    expect(events[0]).not.toHaveProperty("renderedMessage");
  });

  it("propagates an outbox failure so the enclosing transaction rolls the milestone back", async () => {
    tx.smsEvent.createMany.mockRejectedValueOnce(new Error("outbox write failed"));

    await expect(transportService.recordVoyageLoading("voyage-1", "employee-1"))
      .rejects.toThrow("outbox write failed");
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });
});
