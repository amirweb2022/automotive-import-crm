import { beforeEach, describe, expect, it, vi } from "vitest";
const { withTransaction } = vi.hoisted(() => ({ withTransaction: vi.fn() }));
vi.mock("@/lib/db", () => ({ newId: () => "test-id", query: vi.fn(), withTransaction }));
import { costService } from "./service";
const input = { categoryId: "category-1", description: "Port fees", amount: "100.0000", currency: "USD", incurredAt: new Date("2026-12-01T00:00:00.000Z"), notes: null, creationIdempotencyKey: "cost-create-operation-1", initialPayment: { amount: "25.0000", paidAt: new Date("2026-12-01T00:00:00.000Z"), reference: null, notes: null, idempotencyKey: "first-payment-operation-1" } };
const client = { query: vi.fn() };
const costRow = { id: "cost-1", identifier: "CST-000001", vehicleId: "vehicle-1", categoryId: "category-1", description: "Port fees", amount: "100.0000", currency: "USD", incurredAt: new Date("2026-12-01T00:00:00.000Z"), notes: null, creationIdempotencyKey: input.creationIdempotencyKey, creationPayloadHash: "hash", createdById: "employee-1", createdAt: new Date(), updatedAt: new Date() };
function setup(prior: unknown = null) {
  client.query.mockReset().mockImplementation(async (sql: string, params: unknown[] = []) => {
    if (sql.includes("FROM vehicles")) return { rowCount: 1, rows: [{ id: "vehicle-1" }] };
    if (sql.includes("pg_advisory_xact_lock")) return { rowCount: 1, rows: [] };
    if (sql.includes("FROM vehicle_costs WHERE creation_idempotency_key")) return { rowCount: prior ? 1 : 0, rows: prior ? [prior] : [] };
    if (sql.includes("FROM cost_categories")) return { rowCount: 1, rows: [{ id: "category-1" }] };
    if (sql.includes("identifier_counters")) return { rowCount: 1, rows: [{ value: "1" }] };
    if (sql.includes("INSERT INTO vehicle_costs")) return { rowCount: 1, rows: [{ ...costRow, id: params[0], identifier: params[1], creationPayloadHash: params[10], amount: "100.0000" }] };
    if (sql.includes("INSERT INTO cost_payments")) return { rowCount: 1, rows: [{ id: "payment-1" }] };
    return { rowCount: 1, rows: [] };
  });
  withTransaction.mockImplementation((work: (client: typeof client) => Promise<unknown>) => work(client));
}
describe("cost creation with optional initial payment", () => {
  beforeEach(() => { vi.clearAllMocks(); setup(); });
  it("writes the cost, history, and initial payment in one transaction using numeric SQL values", async () => {
    await expect(costService.create("vehicle-1", input, "employee-1")).resolves.toMatchObject({ cost: { id: "test-id" }, replayed: false });
    expect(withTransaction).toHaveBeenCalledOnce();
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO cost_history") && String(sql).includes("after_data"))).toBe(true);
    const paymentCall = client.query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO cost_payments"));
    expect(paymentCall?.[1]).toEqual(["test-id", "test-id", "25.0000", "2026-12-01", null, null, "first-payment-operation-1", expect.any(String), "employee-1"]);
  });
  it("rejects an initial overpayment before inserting cost or payment rows", async () => {
    await expect(costService.create("vehicle-1", { ...input, initialPayment: { ...input.initialPayment, amount: "100.0001" } }, "employee-1")).rejects.toMatchObject({ code: "OVERPAYMENT" });
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO vehicle_costs"))).toBe(false);
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO cost_payments"))).toBe(false);
  });
  it("returns the stored cost when a matching idempotency key is retried", async () => {
    const created = await costService.create("vehicle-1", input, "employee-1");
    setup(created.cost);
    await expect(costService.create("vehicle-1", input, "employee-1")).resolves.toMatchObject({ cost: { id: "test-id" }, replayed: true });
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO vehicle_costs"))).toBe(false);
  });
});
