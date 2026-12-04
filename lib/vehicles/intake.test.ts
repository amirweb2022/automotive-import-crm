import { beforeEach, describe, expect, it, vi } from "vitest";

const { client, db, createCustomerWithin } = vi.hoisted(() => {
  const client = { query: vi.fn(), release: vi.fn() };
  const db = {
    newId: vi.fn(() => "generated-id"), query: vi.fn(),
    withTransaction: vi.fn(async (work: (client: typeof client) => Promise<unknown>) => work(client)),
  };
  return { client, db, createCustomerWithin: vi.fn() };
});
vi.mock("@/lib/db", () => db);
vi.mock("@/lib/customers/service", () => ({ customerService: { createWithin: createCustomerWithin } }));
import { vehicleService } from "./service";

const base = { chassisSuffix: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2024, exteriorColor: null, notes: null };
const rows = (records: unknown[] = []) => ({ rows: records, rowCount: records.length });

describe("atomic vehicle intake using PostgreSQL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.query.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO identifier_counters")) return rows([{ value: "1" }]);
      if (sql.includes("INSERT INTO vehicles") && sql.includes("RETURNING")) return rows([{ id: "vehicle-1", vin: "004352", identifier: "VEH-000001" }]);
      if (sql.includes("INSERT INTO shipment_cases") && sql.includes("RETURNING")) return rows([{ id: "case-1" }]);
      return rows();
    });
    createCustomerWithin.mockResolvedValue({ id: "customer-new" });
  });

  it("creates a vehicle, inline customer link, and optional case in one transaction", async () => {
    const result = await vehicleService.createIntake({
      ...base,
      newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "+989121234567", alternatePhone: null, nationalId: null, notes: null },
      createShipmentCase: true, estimatedArrivalAt: new Date("2026-12-10T00:00:00Z"), clearanceResponsibility: "CUSTOMER", caseNotes: null,
    }, "employee-1");
    expect(result).toMatchObject({ id: "vehicle-1", shipmentCaseId: "generated-id" });
    const calls = client.query.mock.calls;
    expect(calls.some(([sql, values]) => String(sql).includes("INSERT INTO vehicle_customer_relationships") && values?.[2] === "customer-new")).toBe(true);
    expect(calls.some(([sql, values]) => String(sql).includes("INSERT INTO shipment_cases") && values?.[3] === "employee-1")).toBe(true);
    expect(calls.some(([sql]) => String(sql).includes("INSERT INTO shipment_status_history"))).toBe(true);
  });

  it("leaves database writes untouched when inline customer creation fails", async () => {
    createCustomerWithin.mockRejectedValueOnce(new Error("duplicate customer"));
    await expect(vehicleService.createIntake({ ...base, newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "+989121234567" }, createShipmentCase: false }, "employee-1"))
      .rejects.toThrow("duplicate customer");
    expect(client.query).not.toHaveBeenCalled();
  });
});
