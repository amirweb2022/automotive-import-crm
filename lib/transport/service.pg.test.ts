import { beforeEach, describe, expect, it, vi } from "vitest";

const { client, db, state } = vi.hoisted(() => {
  const client = { query: vi.fn(), release: vi.fn() };
  const state = {
    caseRow: { id: "case-1", lifecycle: "OPEN", status: "RECEIVED_IN_DUBAI", clearanceResponsibility: "CUSTOMER", vehicleId: "vehicle-1", estimatedArrivalAt: null },
    openCase: false,
    handover: false,
    clearanceComplete: false,
    eligibleCases: [{ id: "case-1" }],
    batchVehicles: [{ id: "vehicle-1" }, { id: "vehicle-2" }, { id: "vehicle-3" }],
    batchRelationships: [{ vehicleId: "vehicle-1" }, { vehicleId: "vehicle-2" }, { vehicleId: "vehicle-3" }],
    batchCases: [
      { id: "case-1", vehicleId: "vehicle-1", status: "AT_SEA", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
      { id: "case-2", vehicleId: "vehicle-2", status: "READY_FOR_LOADING_AT_LENGEH", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
      { id: "case-3", vehicleId: "vehicle-3", status: "RECEIVED_IN_DUBAI", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
    ],
  };
  const result = (rows: unknown[] = []) => ({ rows, rowCount: rows.length });
  const db = {
    newId: vi.fn(() => "generated-id"),
    query: vi.fn(),
    withTransaction: vi.fn(async (work: (client: typeof client) => Promise<unknown>) => {
      await client.query("BEGIN");
      try {
        const value = await work(client);
        await client.query("COMMIT");
        return value;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }),
  };
  client.query.mockImplementation(async (sql: string, values?: unknown[]) => {
    if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return result();
    if (sql.includes("FROM customers WHERE id=$1 FOR UPDATE")) return result([{ id: "customer-1" }]);
    if (sql.includes("FROM vehicles WHERE id=ANY")) {
      const ids = (values?.[0] as string[] | undefined) ?? [];
      return result(state.batchVehicles.filter((item) => ids.includes(item.id)));
    }
    if (sql.includes("FROM vehicle_customer_relationships WHERE customer_id=$1")) {
      const ids = (values?.[1] as string[] | undefined) ?? [];
      return result(state.batchRelationships.filter((item) => ids.includes(item.vehicleId)));
    }
    if (sql.includes("FROM shipment_cases WHERE vehicle_id=ANY") && sql.includes("lifecycle='OPEN'")) {
      const ids = (values?.[0] as string[] | undefined) ?? [];
      return result(state.batchCases.filter((item) => ids.includes(item.vehicleId)));
    }
    if (sql.includes("SELECT id,status,lifecycle,clearance_responsibility")) {
      const ids = (values?.[0] as string[] | undefined) ?? [];
      if (ids.length === 1 && ids[0] === "case-1") return result([{ ...state.caseRow, clearanceResponsibility: state.caseRow.clearanceResponsibility }]);
      return result(state.batchCases.filter((item) => ids.includes(item.id)));
    }
    if (sql.includes("INSERT INTO shipment_status_history")) return result([{ shipmentCaseId: values?.[1] }]);
    if (sql.includes("INSERT INTO identifier_counters")) return result([{ value: "1" }]);
    if (sql.includes("SELECT lifecycle,vehicle_id AS \"vehicleId\" FROM shipment_cases")) return result([{ lifecycle: state.caseRow.lifecycle, vehicleId: "vehicle-1" }]);
    if (sql.includes("SELECT lifecycle,status,clearance_responsibility") || sql.includes("SELECT lifecycle, status")) return result([state.caseRow]);
    if (sql.includes("SELECT id FROM vehicles WHERE id=$1 FOR UPDATE")) return result([{ id: "vehicle-1" }]);
    if (sql.includes("SELECT id FROM shipment_cases WHERE vehicle_id=$1 AND lifecycle='OPEN'")) return result(state.openCase ? [{ id: "existing-case" }] : []);
    if (sql.includes("SELECT 1 FROM document_handovers")) return result(state.handover ? [{ present: 1 }] : []);
    if (sql.includes("SELECT 1 FROM clearance_processes")) return result(state.clearanceComplete ? [{ present: 1 }] : []);
    if (sql.includes("SELECT completed_at AS \"completedAt\" FROM clearance_processes")) return result(state.clearanceComplete ? [{ completedAt: new Date() }] : []);
    if (sql.includes("SELECT id FROM shipment_cases WHERE vehicle_id=$1 AND lifecycle='OPEN' AND id<>$2")) return result([]);
    if (sql.includes("SELECT id FROM vehicles WHERE id=$1 FOR UPDATE")) return result([{ id: "vehicle-1" }]);
    if (sql.includes("SELECT id FROM shipment_cases WHERE id=$1 FOR UPDATE")) return result([{ id: "case-1" }]);
    if (sql.includes("FROM vehicles WHERE id=$1")) return result([{ id: "vehicle-1", identifier: "VEH-1", vin: "001234", manufacturer: "Honda", model: "Civic", modelYear: 2024, exteriorColor: null, notes: null, createdAt: new Date(), updatedAt: new Date() }]);
    if (sql.includes("INSERT INTO shipment_cases") && sql.includes("RETURNING")) return result([{ id: "case-1", identifier: "SHP-1", vehicleId: "vehicle-1", vehicleAssignedById: "employee-1", lifecycle: "OPEN", status: "RECEIVED_IN_DUBAI", estimatedArrivalAt: null, clearanceResponsibility: null, notes: null, createdAt: new Date(), updatedAt: new Date() }]);
    if (sql.includes("INSERT INTO sea_voyages") && sql.includes("RETURNING")) return result([{ id: "voyage-1", identifier: "VOY-1", vessel_name: "Test vessel" }]);
    if (sql.includes("SELECT id FROM shipment_cases WHERE id=ANY")) return result(state.eligibleCases);
    if (sql.includes("FROM transport_legs WHERE shipment_case_id=ANY")) return result([]);
    if (sql.includes("SELECT shipment_case_id AS \"shipmentCaseId\",max(sequence)")) return result([]);
    if (sql.includes("SELECT 1 FROM clearance_processes WHERE shipment_case_id")) return result(state.clearanceComplete ? [{ present: 1 }] : []);
    if (sql.includes("SELECT id,status,lifecycle,clearance_responsibility")) return result([{ ...state.caseRow, clearanceResponsibility: state.caseRow.clearanceResponsibility }]);
    if (sql.includes("SELECT id,vehicle_id AS \"vehicleId\" FROM shipment_cases WHERE id=$1 FOR UPDATE")) return result([{ lifecycle: state.caseRow.lifecycle, vehicleId: "vehicle-1" }]);
    if (sql.includes("SELECT id FROM shipment_cases WHERE vehicle_id=$1 AND lifecycle='OPEN' AND id<>$2")) return result([]);
    if (sql.includes("SELECT id,shipment_case_id AS \"shipmentCaseId\" FROM sea_voyage_case_assignments")) return result([{ id: "assignment-1", shipmentCaseId: "case-1" }]);
    return result([{ id: "generated-id", occurredAt: new Date() }]);
  });
  return { client, db, state };
});

vi.mock("@/lib/db", () => db);
import { transportService, TransportError } from "./service";

describe("transport PostgreSQL workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.caseRow = { id: "case-1", lifecycle: "OPEN", status: "RECEIVED_IN_DUBAI", clearanceResponsibility: "CUSTOMER", vehicleId: "vehicle-1", estimatedArrivalAt: null };
    state.openCase = false;
    state.handover = false;
    state.clearanceComplete = false;
    state.eligibleCases = [{ id: "case-1" }];
    state.batchVehicles = [{ id: "vehicle-1" }, { id: "vehicle-2" }, { id: "vehicle-3" }];
    state.batchRelationships = [{ vehicleId: "vehicle-1" }, { vehicleId: "vehicle-2" }, { vehicleId: "vehicle-3" }];
    state.batchCases = [
      { id: "case-1", vehicleId: "vehicle-1", status: "AT_SEA", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
      { id: "case-2", vehicleId: "vehicle-2", status: "READY_FOR_LOADING_AT_LENGEH", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
      { id: "case-3", vehicleId: "vehicle-3", status: "RECEIVED_IN_DUBAI", lifecycle: "OPEN", clearanceResponsibility: "CUSTOMER" },
    ];
  });

  it("creates a case and initial status history on the same transaction client", async () => {
    await expect(transportService.createCase({ vehicleId: "vehicle-1", estimatedArrivalAt: null, clearanceResponsibility: null, notes: null }, "employee-1"))
      .resolves.toMatchObject({ id: "case-1", vehicle: { id: "vehicle-1" } });
    expect(db.withTransaction).toHaveBeenCalledOnce();
    expect(client.query).toHaveBeenCalledWith("BEGIN");
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO shipment_status_history"))).toBe(true);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  it("rolls back duplicate vehicle case creation", async () => {
    state.openCase = true;
    await expect(transportService.createCase({ vehicleId: "vehicle-1", estimatedArrivalAt: null, clearanceResponsibility: null, notes: null }, "employee-1"))
      .rejects.toMatchObject<Partial<TransportError>>({ code: "VEHICLE_ALREADY_IN_CASE" });
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO shipment_cases"))).toBe(false);
  });

  it("writes status changes and actor history atomically", async () => {
    state.caseRow.status = "LOADED_ON_VESSEL";
    await transportService.setStatus("case-1", "AT_SEA", "employee-1", "manual correction");
    expect(client.query.mock.calls.some(([sql, values]) => String(sql).includes("UPDATE shipment_cases SET status") && values?.[1] === "AT_SEA")).toBe(true);
    expect(client.query.mock.calls.some(([sql, values]) => String(sql).includes("INSERT INTO shipment_status_history") && values?.[3] === "AT_SEA" && values?.[4] === "employee-1")).toBe(true);
  });

  it("updates only selected customer vehicles and treats an already matching status as a no-op", async () => {
    const outcome = await transportService.setCustomerVehiclesStatus("customer-1", ["vehicle-1", "vehicle-2"], "AT_SEA", "employee-1");
    expect(outcome).toEqual({ updated: ["case-2"], unchanged: ["case-1"], skipped: [] });
    const updates = client.query.mock.calls.filter(([sql]) => String(sql).includes("UPDATE shipment_cases SET status"));
    expect(updates).toHaveLength(1);
    expect(updates[0][1]).toEqual(["case-2", "AT_SEA"]);
    expect(client.query.mock.calls.some(([sql, values]) => String(sql).includes("INSERT INTO shipment_status_history") && values?.[1] === "case-2" && values?.[4] === "employee-1")).toBe(true);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  it("rolls back when any selected vehicle no longer belongs to the customer", async () => {
    state.batchRelationships = [{ vehicleId: "vehicle-1" }];
    await expect(transportService.setCustomerVehiclesStatus("customer-1", ["vehicle-1", "vehicle-2"], "AT_SEA", "employee-1"))
      .rejects.toMatchObject({ code: "INELIGIBLE_VEHICLE" });
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("UPDATE shipment_cases SET status"))).toBe(false);
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO shipment_status_history"))).toBe(false);
  });

  it("rejects entry to company clearance without a completed clearance process and rolls back", async () => {
    state.caseRow.status = "ARRIVED_BEHIND_FENCE";
    state.caseRow.clearanceResponsibility = "COMPANY";
    await expect(transportService.setStatus("case-1", "IN_CLEARANCE", "employee-1"))
      .rejects.toMatchObject({ code: "CLEARANCE_INCOMPLETE" });
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
  });

  it("records handover and requested case closure as one atomic operation", async () => {
    state.caseRow.status="ARRIVED_BEHIND_FENCE";
    await transportService.recordHandover("case-1", { recipientName: "Recipient", handedOverAt: new Date("2026-12-01"), closeCase: true, closureReason: "Delivered" }, "employee-1");
    const calls = client.query.mock.calls.map(([sql]) => String(sql));
    expect(calls.findIndex(sql => sql.includes("INSERT INTO document_handovers"))).toBeLessThan(calls.findIndex(sql => sql.includes("UPDATE shipment_cases SET lifecycle='CLOSED'")));
    expect(calls.some(sql => sql.includes("INSERT INTO shipment_case_lifecycle_history"))).toBe(true);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  it("rejects handover before arrival without writes", async () => {
    state.caseRow.status = "READY_FOR_LOADING_AT_LENGEH";
    await expect(transportService.recordHandover("case-1", { recipientName: "Recipient", handedOverAt: new Date() }, "employee-1"))
      .rejects.toMatchObject({ code: "NOT_ARRIVED" });
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO document_handovers"))).toBe(false);
  });

  it("appends a lifecycle history row when reopening", async () => {
    state.caseRow.lifecycle = "CLOSED";
    await transportService.reopenCase("case-1", "employee-1", "reopened");
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("UPDATE shipment_cases SET lifecycle='OPEN'"))).toBe(true);
    expect(client.query.mock.calls.some(([sql, values]) => String(sql).includes("INSERT INTO shipment_case_lifecycle_history") && values?.[2] === "employee-1")).toBe(true);
  });

  it("creates a voyage and appends selected assignment records in a transaction", async () => {
    await expect(transportService.createVoyage({ vesselName: "Test vessel", estimatedDepartureAt: new Date(), estimatedArrivalAt: new Date(), actualDepartureAt: null, actualArrivalAt: null, notes: null, shipmentCaseIds: ["case-1"] }, "employee-1"))
      .resolves.toMatchObject({ id: "voyage-1" });
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO sea_voyage_case_assignments"))).toBe(true);
    expect(client.query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO transport_legs"))).toBe(true);
  });
});
