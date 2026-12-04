import { beforeEach, describe, expect, it, vi } from "vitest";
const { client, db } = vi.hoisted(() => {
  const client = { query: vi.fn() };
  return { client, db: { newId: vi.fn(() => "transfer-id"), withTransaction: vi.fn(async (work: (client: typeof client) => Promise<unknown>) => work(client)) } };
});
vi.mock("@/lib/db", () => db);
import { transferSchema, transferVehicleOwnership } from "./ownership";
const result = (rows: unknown[] = []) => ({ rows, rowCount: rows.length });

describe("vehicle ownership history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    client.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id FROM vehicles")) return result([{ id: "vehicle-1" }]);
      if (sql.includes("SELECT id FROM customers")) return result([{ id: "owner-2" }]);
      if (sql.includes("SELECT id,owner_id AS")) return result([{ id: "previous-transfer", ownerId: "owner-1" }]);
      if (sql.includes("INSERT INTO vehicle_ownership_history")) return result([{ id: "transfer-id", ownerId: "owner-2", previousOwnerId: "owner-1" }]);
      return result();
    });
  });

  it("requires exactly one existing or new owner", () => {
    expect(transferSchema.safeParse({ effectiveAt: "2026-12-04" }).success).toBe(false);
    expect(transferSchema.safeParse({ effectiveAt: "2026-12-04", ownerId: "owner-1", newOwner: { type: "INDIVIDUAL", displayName: "New owner" } }).success).toBe(false);
  });

  it("locks the vehicle and appends a transfer with the previous owner and actor", async () => {
    await transferVehicleOwnership("vehicle-1", "employee-1", { effectiveAt: "2026-12-04", ownerId: "owner-2" });
    expect(client.query.mock.calls[0][0]).toContain("FOR UPDATE");
    const insert = client.query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO vehicle_ownership_history"));
    expect(insert?.[1]).toEqual(["transfer-id", "vehicle-1", "owner-2", "owner-1", "2026-12-04", "employee-1", null]);
  });

  it("rejects a duplicate owner without appending another history row", async () => {
    client.query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id FROM vehicles")) return result([{ id: "vehicle-1" }]);
      if (sql.includes("SELECT id FROM customers")) return result([{ id: "owner-1" }]);
      if (sql.includes("SELECT id,owner_id AS")) return result([{ ownerId: "owner-1" }]);
      return result();
    });
    await expect(transferVehicleOwnership("vehicle-1", "employee-1", { effectiveAt: "2026-12-04", ownerId: "owner-1" })).rejects.toMatchObject({ status: 409 });
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO vehicle_ownership_history"))).toBe(false);
  });
});
