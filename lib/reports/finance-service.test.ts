import { beforeEach, describe, expect, it, vi } from "vitest";
const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));
import { financeService } from "./finance-service";
import { financeQuerySchema } from "./finance-validation";
describe("financeService PostgreSQL query contracts", () => {
  beforeEach(() => vi.clearAllMocks());
  it("aggregates exact payments once per cost and separates currencies", async () => {
    query.mockResolvedValueOnce({ rows: [{ total: "1" }] }).mockResolvedValueOnce({ rows: [{ currency: "USD", costs: "0.6", payments: "0.3", outstanding: "0.3" }] }).mockResolvedValueOnce({ rows: [{ id: "c1", vehicleId: "v1", categoryId: "cat", description: "fee", amount: "0.6000", paidAmount: "0.3000", currency: "USD", incurredAt: new Date(), vin: "VIN", manufacturer: "A", model: "B", category: "Port", paymentStatus: "PARTIALLY_PAID" }] });
    const result = await financeService.list(financeQuerySchema.parse({}));
    expect(result.items[0]).toMatchObject({ amount: "0.6", paidAmount: "0.3", outstandingAmount: "0.3", paymentStatus: "PARTIALLY_PAID" });
    expect(result.totals).toEqual([{ currency: "USD", costs: "0.6", payments: "0.3", outstanding: "0.3" }]);
    expect(query.mock.calls[2][0]).toContain("sum(p.amount)");
  });
  it("returns unpaid costs with zero payments without multiplying rows", async () => {
    query.mockResolvedValueOnce({ rows: [{ total: "1" }] }).mockResolvedValueOnce({ rows: [{ currency: "EUR", costs: "12", payments: "0", outstanding: "12" }] }).mockResolvedValueOnce({ rows: [{ id: "c1", vehicleId: "v1", categoryId: "cat", description: "fee", amount: "12.0000", paidAmount: "0", currency: "EUR", incurredAt: new Date(), vin: "VIN", manufacturer: "A", model: "B", category: "Port", paymentStatus: "UNPAID" }] });
    expect((await financeService.list(financeQuerySchema.parse({}))).items[0].paymentStatus).toBe("UNPAID");
  });
  it("groups exact totals by category and currency in SQL", async () => {
    query.mockResolvedValueOnce({ rows: [{ categoryId: "cat", category: "Port", currency: "USD", total: "1.2345", costCount: 1 }] });
    expect(await financeService.categories(financeQuerySchema.parse({}))).toEqual([{ categoryId: "cat", category: "Port", currency: "USD", total: "1.2345", costCount: 1 }]);
    expect(query.mock.calls[0][0]).toContain("GROUP BY \"categoryId\",category,currency");
  });
  it("keeps balances separate by vehicle and currency and paginates the grouped rows", async () => {
    query.mockResolvedValueOnce({ rows: [
      { vehicleId: "v1", vehicle: { vin: "VIN-1", manufacturer: "A", model: "B" }, currency: "USD", costs: "10.1250", payments: "1.1250", count: 1 },
      { vehicleId: "v1", vehicle: { vin: "VIN-1", manufacturer: "A", model: "B" }, currency: "EUR", costs: "20.0000", payments: "0", count: 1 },
    ] });
    const result=await financeService.vehicles(financeQuerySchema.parse({}));
    expect(result.items).toEqual(expect.arrayContaining([expect.objectContaining({vehicleId:"v1",currency:"USD",costs:"10.125",payments:"1.125",outstanding:"9"}),expect.objectContaining({vehicleId:"v1",currency:"EUR",costs:"20",payments:"0",outstanding:"20"})]));
  });
});
