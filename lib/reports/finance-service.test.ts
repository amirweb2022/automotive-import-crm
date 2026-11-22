import { beforeEach, describe, expect, it, vi } from "vitest";
const prisma = vi.hoisted(() => ({ vehicleCost: { groupBy: vi.fn(), findMany: vi.fn() }, costPayment: { groupBy: vi.fn() }, costCategory: { findMany: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma }));
import { financeService } from "./finance-service";
import { financeQuerySchema } from "./finance-validation";
import { Prisma } from "@/generated/prisma/client";
const decimal = (value: string) => new Prisma.Decimal(value);
describe("financeService", () => {
  beforeEach(() => { vi.clearAllMocks(); prisma.vehicleCost.groupBy.mockResolvedValue([{ currency: "USD", _sum: { amount: decimal("0.6000") } }]); prisma.vehicleCost.findMany.mockResolvedValue([]); });
  it("sums multiple exact payments once and separates currencies", async () => {
    prisma.vehicleCost.findMany.mockResolvedValueOnce([{ id: "c1", vehicleId: "v1", categoryId: "cat", description: "fee", amount: decimal("0.6000"), currency: "USD", incurredAt: new Date(), vehicle: { vin: "VIN", manufacturer: "A", model: "B" }, category: { name: "Port" }, payments: [{ amount: decimal("0.1000") }, { amount: decimal("0.2000") }] }]);
    const result = await financeService.list(financeQuerySchema.parse({}));
    expect(result.items[0]).toMatchObject({ amount: "0.6", paidAmount: "0.3", outstandingAmount: "0.3", paymentStatus: "PARTIALLY_PAID" });
    expect(result.totals).toEqual([{ currency: "USD", costs: "0.6", payments: "0.3", outstanding: "0.3" }]);
  });
  it("recognizes zero-payment unpaid costs and pays in full without join multiplication", async () => {
    prisma.vehicleCost.findMany.mockResolvedValueOnce([{ id: "c1", vehicleId: "v1", categoryId: "cat", description: "fee", amount: decimal("12.0000"), currency: "EUR", incurredAt: new Date(), vehicle: { vin: "VIN", manufacturer: "A", model: "B" }, category: { name: "Port" }, payments: [] }]);
    expect((await financeService.list(financeQuerySchema.parse({}))).items[0].paymentStatus).toBe("UNPAID");
  });
  it("uses database currency/category grouping for category totals", async () => {
    prisma.vehicleCost.groupBy.mockResolvedValueOnce([{ categoryId: "cat", currency: "USD", _sum: { amount: decimal("1.2345") }, _count: { _all: 1 } }]); prisma.costCategory.findMany.mockResolvedValue([{ id: "cat", name: "Port" }]);
    expect(await financeService.categories(financeQuerySchema.parse({}))).toEqual([{ categoryId: "cat", category: "Port", currency: "USD", total: "1.2345", costCount: 1 }]);
  });
  it("groups vehicle balances by vehicle and currency without merging currencies", async () => {
    prisma.vehicleCost.findMany.mockResolvedValueOnce([
      { id: "c1", vehicleId: "v1", currency: "USD", amount: decimal("10.1250"), payments: [{ amount: decimal("1.1250") }], vehicle: { vin: "VIN-1", manufacturer: "A", model: "B" } },
      { id: "c2", vehicleId: "v1", currency: "EUR", amount: decimal("20.0000"), payments: [], vehicle: { vin: "VIN-1", manufacturer: "A", model: "B" } },
    ]);
    const result = await financeService.vehicles(financeQuerySchema.parse({}));
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ vehicleId: "v1", currency: "USD", costs: "10.125", payments: "1.125", outstanding: "9" }),
      expect.objectContaining({ vehicleId: "v1", currency: "EUR", costs: "20", payments: "0", outstanding: "20" }),
    ]));
  });
});
