import { newId, query, withTransaction } from "@/lib/db";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { StartClearanceInput, StepDefinitionInput } from "./validation";
import { canStartClearance } from "./rules";
import type { PoolClient } from "pg";

export class ClearanceError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409,
  ) {
    super(message);
    this.name = "ClearanceError";
  }
}

type EmployeeSummary = { id: string; fullName: string };
type ClearanceHistoryEntry = {
  id: string;
  clearanceProcessId: string;
  actorId: string;
  action: string;
  stepProgressId: string | null;
  details: unknown;
  occurredAt: Date;
  actor: EmployeeSummary;
};
type HandoverRow = {
  id: string;
  shipmentCaseId: string;
  recipientName: string;
  handedOverAt: Date;
  notes: string | null;
  createdById: string;
  createdAt: Date;
  createdBy: { fullName: string };
};
type VehicleSummary = {
  id: string;
  identifier: string;
  vin: string;
  manufacturer: string | null;
  model: string | null;
  modelYear: number | null;
  exteriorColor: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  vesselName:string|null;
  partNumber:string|null;
};
type ShipmentCaseSummary = {
  id: string;
  identifier: string;
  vehicleId: string;
  lifecycle: string;
  status: string;
  clearanceResponsibility: string | null;
  destination: string | null;
  estimatedArrivalAt: Date | null;
  portEntryAt: Date | null;
  closedAt: Date | null;
  closedById: string | null;
  closureReason: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  vehicle: VehicleSummary;
  handovers: HandoverRow[];
  closedBy: EmployeeSummary | null;
};
type ClearanceStep = {
  id: string;
  clearanceProcessId: string;
  stepDefinitionId: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isRequired: boolean;
  startedAt: Date | null;
  completedAt: Date | null;
  completedById: string | null;
  notes: string | null;
  completedBy: EmployeeSummary | null;
};
type ClearanceProcess = {
  id: string;
  identifier: string;
  shipmentCaseId: string;
  assignedEmployeeId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  shipmentCase: ShipmentCaseSummary;
  assignedEmployee: EmployeeSummary | null;
  steps: ClearanceStep[];
  history: ClearanceHistoryEntry[];
};
const processSelect = `p.id, p.identifier, p.shipment_case_id AS "shipmentCaseId", p.assigned_employee_id AS "assignedEmployeeId", p.started_at AS "startedAt", p.completed_at AS "completedAt", p.notes, p.created_at AS "createdAt", p.updated_at AS "updatedAt"`;
const definitionSelect = `id, name, description, sort_order AS "sortOrder", is_required AS "isRequired", is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"`;

async function loadProcess(id: string, client?: PoolClient): Promise<ClearanceProcess | null> {
  const run = <T extends import("pg").QueryResultRow>(sql: string, values: unknown[] = []) =>
    client ? client.query<T>(sql, values) : query<T>(sql, values);
  const processResult = await run<
    Omit<ClearanceProcess, "shipmentCase" | "assignedEmployee" | "steps" | "history">
  >(`SELECT ${processSelect} FROM clearance_processes p WHERE p.id = $1`, [id]);
  const process = processResult.rows[0];
  if (!process) return null;
  const [caseResult, assigneeResult, stepsResult, historyResult] = await Promise.all([
    run<ShipmentCaseSummary>(
      `SELECT s.id, s.identifier, s.vehicle_id AS "vehicleId", s.lifecycle, s.status, s.clearance_responsibility AS "clearanceResponsibility", s.destination, s.estimated_arrival_at AS "estimatedArrivalAt", s.port_entry_at AS "portEntryAt", s.closed_at AS "closedAt", s.closed_by_id AS "closedById", s.closure_reason AS "closureReason", s.notes, s.created_at AS "createdAt", s.updated_at AS "updatedAt", jsonb_build_object('id',v.id,'identifier',v.identifier,'vin',v.vin,'manufacturer',v.manufacturer,'model',v.model,'modelYear',v.model_year,'exteriorColor',v.exterior_color,'notes',v.notes,'createdAt',v.created_at,'updatedAt',v.updated_at,'vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1)) AS vehicle FROM shipment_cases s JOIN vehicles v ON v.id = s.vehicle_id WHERE s.id = $1`,
      [process.shipmentCaseId],
    ),
    run<EmployeeSummary>(`SELECT id, full_name AS "fullName" FROM employees WHERE id = $1`, [
      process.assignedEmployeeId,
    ]),
    run<ClearanceStep>(
      `SELECT sp.id, sp.clearance_process_id AS "clearanceProcessId", sp.step_definition_id AS "stepDefinitionId", sp.name, sp.description, sp.sort_order AS "sortOrder", sp.is_required AS "isRequired", sp.started_at AS "startedAt", sp.completed_at AS "completedAt", sp.completed_by_id AS "completedById", sp.notes, CASE WHEN e.id IS NULL THEN NULL ELSE jsonb_build_object('id',e.id,'fullName',e.full_name) END AS "completedBy" FROM clearance_step_progress sp LEFT JOIN employees e ON e.id=sp.completed_by_id WHERE sp.clearance_process_id=$1 ORDER BY sp.sort_order ASC`,
      [id],
    ),
    run<ClearanceHistoryEntry>(
      `SELECT h.id, h.clearance_process_id AS "clearanceProcessId", h.actor_id AS "actorId", h.action, h.step_progress_id AS "stepProgressId", h.details, h.occurred_at AS "occurredAt", jsonb_build_object('id',e.id,'fullName',e.full_name) AS actor FROM clearance_history h JOIN employees e ON e.id=h.actor_id WHERE h.clearance_process_id=$1 ORDER BY h.occurred_at ASC`,
      [id],
    ),
  ]);
  const caseRow = caseResult.rows[0];
  if (!caseRow) return null;
  const handovers = await run<HandoverRow>(
    `SELECT h.id, h.shipment_case_id AS "shipmentCaseId", h.recipient_name AS "recipientName", h.handed_over_at AS "handedOverAt", h.notes, h.created_by_id AS "createdById", h.created_at AS "createdAt", jsonb_build_object('fullName',e.full_name) AS "createdBy" FROM document_handovers h JOIN employees e ON e.id=h.created_by_id WHERE h.shipment_case_id=$1 ORDER BY h.handed_over_at ASC`,
    [process.shipmentCaseId],
  );
  const closedBy = caseRow.closedById
    ? await run<EmployeeSummary>(
        `SELECT id, full_name AS "fullName" FROM employees WHERE id=$1`,
        [caseRow.closedById],
      )
    : { rows: [] as EmployeeSummary[] };
  return {
    ...process,
    shipmentCase: { ...caseRow, handovers: handovers.rows, closedBy: closedBy.rows[0] ?? null },
    assignedEmployee: assigneeResult.rows[0] ?? null,
    steps: stepsResult.rows,
    history: historyResult.rows,
  };
}

async function writeStatus(
  client: import("pg").PoolClient,
  shipmentCaseId: string,
  status: "IN_CLEARANCE" | "CLEARED",
  actorId: string,
  reason: string,
) {
  const result = await client.query<{
    id: string;
    status: string;
    lifecycle: string;
    clearance_responsibility: string | null;
  }>(
    `SELECT id, status, lifecycle, clearance_responsibility FROM shipment_cases WHERE id=$1 FOR UPDATE`,
    [shipmentCaseId],
  );
  const current = result.rows[0];
  if (!current) throw new ClearanceError("NOT_FOUND", "Shipment case not found", 404);
  if (
    current.lifecycle !== "OPEN" ||
    current.clearance_responsibility !== "COMPANY" ||
    (status === "IN_CLEARANCE" && current.status !== "ARRIVED_BEHIND_FENCE") ||
    (status === "CLEARED" && current.status !== "IN_CLEARANCE")
  )
    throw new ClearanceError("INVALID_TRANSITION", "Clearance status transition is not allowed");
  if (status === "CLEARED") {
    const process = await client.query(
      `SELECT completed_at FROM clearance_processes WHERE shipment_case_id=$1`,
      [shipmentCaseId],
    );
    if (!process.rows[0]?.completed_at)
      throw new ClearanceError(
        "CLEARANCE_INCOMPLETE",
        "A completed clearance process is required for this status",
      );
  }
  await client.query(`UPDATE shipment_cases SET status=$2, updated_at=now() WHERE id=$1`, [
    shipmentCaseId,
    status,
  ]);
  await client.query(
    `INSERT INTO shipment_status_history (id, shipment_case_id, from_status, to_status, actor_id, reason) VALUES ($1,$2,$3,$4,$5,$6)`,
    [newId(), shipmentCaseId, current.status, status, actorId, reason],
  );
}

async function writeHistory(
  client: import("pg").PoolClient,
  processId: string,
  actorId: string,
  action: string,
  details?: unknown,
  stepId?: string,
) {
  await client.query(
    `INSERT INTO clearance_history (id, clearance_process_id, actor_id, action, step_progress_id, details) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [
      newId(),
      processId,
      actorId,
      action,
      stepId ?? null,
      details == null ? null : JSON.stringify(details),
    ],
  );
}

export const clearanceService = {
  async list(q: string, progress: "all" | "active" | "completed", assignedEmployeeId?: string, vesselFilters:{vesselName?:string;partNumber?:string}={}) {
    const values: unknown[] = [];
    const filters: string[] = [];
    if (progress === "active") filters.push("p.completed_at IS NULL");
    if (progress === "completed") filters.push("p.completed_at IS NOT NULL");
    if (assignedEmployeeId) {
      values.push(assignedEmployeeId);
      filters.push(`p.assigned_employee_id=$${values.length}`);
    }
    if (q) {
      values.push(`%${q}%`);
      filters.push(
        `(p.identifier ILIKE $${values.length} OR s.identifier ILIKE $${values.length} OR v.vin ILIKE $${values.length} OR v.identifier ILIKE $${values.length} OR v.model ILIKE $${values.length} OR EXISTS (SELECT 1 FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id AND va.id=(SELECT va2.id FROM vessel_shipment_case_assignments va2 WHERE va2.shipment_case_id=s.id ORDER BY va2.assigned_at DESC,va2.id DESC LIMIT 1) AND (vs.vessel_name ILIKE $${values.length} OR vs.part_number::text ILIKE $${values.length}))`,
      );
    }
    if(vesselFilters.vesselName){values.push(vesselFilters.vesselName);filters.push(`(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1)=$${values.length}`);}
    if(vesselFilters.partNumber){values.push(vesselFilters.partNumber);filters.push(`(SELECT vs.part_number FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1)=$${values.length}::bigint`);}
    const ids = await query<{ id: string }>(
      `SELECT p.id FROM clearance_processes p JOIN shipment_cases s ON s.id=p.shipment_case_id JOIN vehicles v ON v.id=s.vehicle_id ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""} ORDER BY p.started_at DESC`,
      values,
    );
    return (await Promise.all(ids.rows.map((row) => loadProcess(row.id)))).filter(
      (row): row is ClearanceProcess => row !== null,
    );
  },
  get(id: string) {
    return loadProcess(id);
  },
  async start(input: StartClearanceInput, actorId: string) {
    return withTransaction(async (client) => {
      const cases = await client.query<{
        lifecycle: string;
        status: string;
        clearanceResponsibility: string | null;
      }>(
        `SELECT lifecycle, status, clearance_responsibility AS "clearanceResponsibility" FROM shipment_cases WHERE id=$1 FOR UPDATE`,
        [input.shipmentCaseId],
      );
      const current = cases.rows[0];
      if (!current) throw new ClearanceError("NOT_FOUND", "Shipment case not found", 404);
      const hasProcess =
        (
          await client.query(`SELECT 1 FROM clearance_processes WHERE shipment_case_id=$1`, [
            input.shipmentCaseId,
          ])
        ).rowCount !== 0;
      if (!canStartClearance({ ...current, hasProcess }))
        throw new ClearanceError(
          hasProcess ? "DUPLICATE_CLEARANCE" : "INELIGIBLE_CASE",
          hasProcess
            ? "Clearance process already exists"
            : "Case must be open, arrived behind the fence, and assigned to company clearance",
        );
      const assigneeId = input.assignedEmployeeId ?? actorId;
      if (
        !(
          await client.query(`SELECT 1 FROM employees WHERE id=$1 AND is_active=true`, [assigneeId])
        ).rowCount
      )
        throw new ClearanceError("INVALID_ASSIGNEE", "Assigned employee is not active");
      const definitions = await client.query<{
        id: string;
        name: string;
        description: string | null;
        sortOrder: number;
        isRequired: boolean;
      }>(
        `SELECT id, name, description, sort_order AS "sortOrder", is_required AS "isRequired" FROM clearance_step_definitions WHERE is_active=true ORDER BY sort_order, id`,
      );
      const processId = newId();
      const identifier = await nextTransportIdentifier(client, "clearance");
      await client.query(
        `INSERT INTO clearance_processes (id, identifier, shipment_case_id, assigned_employee_id, notes, updated_at) VALUES ($1,$2,$3,$4,$5,now())`,
        [processId, identifier, input.shipmentCaseId, assigneeId, input.notes ?? null],
      );
      for (const step of definitions.rows)
        await client.query(
          `INSERT INTO clearance_step_progress (id, clearance_process_id, step_definition_id, name, description, sort_order, is_required) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            newId(),
            processId,
            step.id,
            step.name,
            step.description,
            step.sortOrder,
            step.isRequired,
          ],
        );
      await writeStatus(
        client,
        input.shipmentCaseId,
        "IN_CLEARANCE",
        actorId,
        "Company clearance started",
      );
      await writeHistory(client, processId, actorId, "PROCESS_STARTED", {
        stepCount: definitions.rowCount ?? 0,
      });
      return loadProcess(processId, client);
    });
  },
  async update(
    id: string,
    data: { assignedEmployeeId?: string | null; notes?: string | null },
    actorId: string,
  ) {
    return withTransaction(async (client) => {
      const result = await client.query(
        `SELECT completed_at AS "completedAt" FROM clearance_processes WHERE id=$1 FOR UPDATE`,
        [id],
      );
      const process = result.rows[0] as { completedAt: Date | null } | undefined;
      if (!process) throw new ClearanceError("NOT_FOUND", "Clearance process not found", 404);
      if (process.completedAt)
        throw new ClearanceError("ALREADY_COMPLETED", "Completed clearance cannot be changed");
      if (
        data.assignedEmployeeId &&
        !(
          await client.query(`SELECT 1 FROM employees WHERE id=$1 AND is_active=true`, [
            data.assignedEmployeeId,
          ])
        ).rowCount
      )
        throw new ClearanceError("INVALID_ASSIGNEE", "Assigned employee is not active");
      await client.query(
        `UPDATE clearance_processes SET assigned_employee_id=CASE WHEN $2 THEN $3::uuid ELSE assigned_employee_id END, notes=CASE WHEN $4 THEN $5 ELSE notes END, updated_at=now() WHERE id=$1`,
        [
          id,
          data.assignedEmployeeId !== undefined,
          data.assignedEmployeeId ?? null,
          data.notes !== undefined,
          data.notes ?? null,
        ],
      );
      await writeHistory(client, id, actorId, "PROCESS_UPDATED", data);
      return loadProcess(id, client);
    });
  },
  async updateStep(
    id: string,
    stepId: string,
    action: "start" | "complete",
    notes: string | null | undefined,
    actorId: string,
  ) {
    return withTransaction(async (client) => {
      const process = await client.query(
        `SELECT completed_at FROM clearance_processes WHERE id=$1 FOR UPDATE`,
        [id],
      );
      if (!process.rowCount)
        throw new ClearanceError("NOT_FOUND", "Clearance process not found", 404);
      if (process.rows[0].completed_at)
        throw new ClearanceError("ALREADY_COMPLETED", "Completed clearance cannot be changed");
      const stepResult = await client.query(
        `SELECT id, started_at AS "startedAt", completed_at AS "completedAt" FROM clearance_step_progress WHERE id=$1 AND clearance_process_id=$2 FOR UPDATE`,
        [stepId, id],
      );
      const step = stepResult.rows[0] as
        { id: string; startedAt: Date | null; completedAt: Date | null } | undefined;
      if (!step) throw new ClearanceError("STEP_NOT_FOUND", "Clearance step not found", 404);
      if (action === "start" && step.startedAt)
        throw new ClearanceError("STEP_ALREADY_STARTED", "Step has already started");
      if (action === "complete" && !step.startedAt)
        throw new ClearanceError("STEP_NOT_STARTED", "Start the step before completing it");
      if (action === "complete" && step.completedAt)
        throw new ClearanceError("STEP_ALREADY_COMPLETED", "Step has already completed");
      if (action === "start")
        await client.query(
          `UPDATE clearance_step_progress SET started_at=now(), notes=CASE WHEN $2 THEN $3 ELSE notes END WHERE id=$1`,
          [stepId, notes !== undefined, notes ?? null],
        );
      else
        await client.query(
          `UPDATE clearance_step_progress SET completed_at=now(), completed_by_id=$2, notes=CASE WHEN $3 THEN $4 ELSE notes END WHERE id=$1`,
          [stepId, actorId, notes !== undefined, notes ?? null],
        );
      await writeHistory(
        client,
        id,
        actorId,
        action === "start" ? "STEP_STARTED" : "STEP_COMPLETED",
        notes ? { notes } : undefined,
        stepId,
      );
      return (
        await client.query(
          `SELECT id, clearance_process_id AS "clearanceProcessId", step_definition_id AS "stepDefinitionId", name, description, sort_order AS "sortOrder", is_required AS "isRequired", started_at AS "startedAt", completed_at AS "completedAt", completed_by_id AS "completedById", notes FROM clearance_step_progress WHERE id=$1`,
          [stepId],
        )
      ).rows[0];
    });
  },
  async complete(id: string, actorId: string) {
    return withTransaction(async (client) => {
      const result = await client.query(
        `SELECT id, shipment_case_id AS "shipmentCaseId", completed_at AS "completedAt" FROM clearance_processes WHERE id=$1 FOR UPDATE`,
        [id],
      );
      const process = result.rows[0] as
        { id: string; shipmentCaseId: string; completedAt: Date | null } | undefined;
      if (!process) throw new ClearanceError("NOT_FOUND", "Clearance process not found", 404);
      if (process.completedAt)
        throw new ClearanceError("ALREADY_COMPLETED", "Clearance process already completed");
      const incomplete = await client.query(
        `SELECT 1 FROM clearance_step_progress WHERE clearance_process_id=$1 AND is_required=true AND (started_at IS NULL OR completed_at IS NULL) LIMIT 1`,
        [id],
      );
      if (incomplete.rowCount)
        throw new ClearanceError(
          "REQUIRED_STEPS_INCOMPLETE",
          "All required steps must be started and completed",
        );
      await client.query(
        `UPDATE clearance_processes SET completed_at=now(), updated_at=now() WHERE id=$1`,
        [id],
      );
      await writeStatus(
        client,
        process.shipmentCaseId,
        "CLEARED",
        actorId,
        "Company clearance completed",
      );
      await writeHistory(client, id, actorId, "PROCESS_COMPLETED");
      return loadProcess(id, client);
    });
  },
  async definitions() {
    return (
      await query<{
        id: string;
        name: string;
        description: string | null;
        sortOrder: number;
        isRequired: boolean;
        isActive: boolean;
      }>(`SELECT ${definitionSelect} FROM clearance_step_definitions ORDER BY sort_order, id`)
    ).rows;
  },
  async employees() {
    return (
      await query<EmployeeSummary>(
        `SELECT id, full_name AS "fullName" FROM employees WHERE is_active=true ORDER BY full_name ASC`,
      )
    ).rows;
  },
  async createDefinition(data: StepDefinitionInput) {
    const id = newId();
    const result = await query(
      `INSERT INTO clearance_step_definitions (id,name,description,sort_order,is_required,is_active,updated_at) VALUES ($1,$2,$3,$4,$5,$6,now()) RETURNING ${definitionSelect}`,
      [id, data.name, data.description ?? null, data.sortOrder, data.isRequired, data.isActive],
    );
    return result.rows[0];
  },
  async updateDefinition(id: string, data: Partial<StepDefinitionInput>) {
    return withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT id FROM clearance_step_definitions WHERE id=$1 FOR UPDATE`,
        [id],
      );
      if (!existing.rowCount)
        throw new ClearanceError("NOT_FOUND", "Clearance step not found", 404);
      const fields: string[] = [];
      const values: unknown[] = [];
      const columns = {
        name: "name",
        description: "description",
        sortOrder: "sort_order",
        isRequired: "is_required",
        isActive: "is_active",
      } as const;
      for (const key of Object.keys(columns) as (keyof typeof columns)[])
        if (data[key] !== undefined) {
          values.push(data[key]);
          fields.push(`${columns[key]}=$${values.length}`);
        }
      if (fields.length) {
        values.push(id);
        await client.query(
          `UPDATE clearance_step_definitions SET ${fields.join(",")},updated_at=now() WHERE id=$${values.length}`,
          values,
        );
      }
      return (
        await client.query(
          `SELECT ${definitionSelect} FROM clearance_step_definitions WHERE id=$1`,
          [id],
        )
      ).rows[0];
    });
  },
  async eligibleCases(q = "", vesselFilters:{vesselName?:string;partNumber?:string}={}) {
    const values:unknown[]=[q,`%${q}%`];const clauses:string[]=["s.lifecycle='OPEN'","s.status='ARRIVED_BEHIND_FENCE'","s.clearance_responsibility='COMPANY'","p.id IS NULL","($1='' OR s.identifier ILIKE $2 OR v.identifier ILIKE $2 OR v.vin ILIKE $2 OR v.model ILIKE $2 OR vessel.vessel_name ILIKE $2 OR vessel.part_number ILIKE $2)"];
    if(vesselFilters.vesselName){values.push(vesselFilters.vesselName);clauses.push(`vessel.vessel_name=$${values.length}`);}
    if(vesselFilters.partNumber){values.push(vesselFilters.partNumber);clauses.push(`vessel.part_number=$${values.length}`);}
    const result = await query(
      `SELECT s.id, s.identifier, s.vehicle_id AS "vehicleId", s.lifecycle, s.status, s.clearance_responsibility AS "clearanceResponsibility", s.destination, s.created_at AS "createdAt", s.updated_at AS "updatedAt", to_jsonb(v) AS vehicle,vessel.vessel_name AS "vesselName",vessel.part_number AS "partNumber" FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id LEFT JOIN clearance_processes p ON p.shipment_case_id=s.id LEFT JOIN LATERAL (SELECT vs.vessel_name,vs.part_number::text AS part_number FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1) vessel ON true WHERE ${clauses.join(" AND ")} ORDER BY s.updated_at DESC LIMIT 100`,
      values,
    );
    return result.rows;
  },
};
