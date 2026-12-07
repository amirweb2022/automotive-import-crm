import { newId, query, withTransaction } from "@/lib/db";
import type { PoolClient } from "pg";
import { nextTransportIdentifier } from "./identifiers";
import { followingShipmentStatus } from "./status-transition";
import type { PersistedShipmentStatusCode, ShipmentStatusCode } from "./status-transition";
import type { CaseInput, CarrierInput, TripInput, VoyageInput } from "./validation";
export class TransportError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
type ClearanceResponsibility = "COMPANY" | "CUSTOMER";
type ShipmentStatus = PersistedShipmentStatusCode;
type VehicleOptionRow = { id: string; identifier: string; vin: string; manufacturer: string | null; model: string | null; modelYear?: number | null; vesselName?:string|null; partNumber?:string|null };
type CaseOptionRow = { id: string; identifier: string; vehicleId: string; vehicleAssignedById: string; lifecycle: string; status: ShipmentStatus; estimatedArrivalAt: Date | null; portEntryAt: Date | null; clearanceResponsibility: ClearanceResponsibility | null; notes: string | null; closedAt: Date | null; closedById: string | null; closureReason: string | null; createdAt: Date; updatedAt: Date; vesselName:string|null;partNumber:string|null; vehicle: VehicleOptionRow };
type VoyageListRow = { id:string;identifier:string;vesselName:string;originPort:string;destinationPort:string;estimatedDepartureAt:Date;actualDepartureAt:Date|null;estimatedArrivalAt:Date;actualArrivalAt:Date|null;notes:string|null;createdAt:Date;updatedAt:Date;vehicleCount:number;assignments:{id:string}[] };
type CarrierListRow = {id:string;identifier:string;registrationPlate:string;driverName:string;driverPhone:string|null;capacity:number;isActive:boolean;notes:string|null;createdAt:Date;updatedAt:Date};
type TripListRow = {id:string;identifier:string;carrierId:string;origin:string;destination:string;plannedDepartureAt:Date;actualDepartureAt:Date|null;estimatedArrivalAt:Date;actualArrivalAt:Date|null;parkingLocation:string|null;notes:string|null;createdAt:Date;updatedAt:Date;carrier:CarrierListRow;vehicleCount:number;assignments:{shipmentCase:{id:string}}[]};
type EmployeeName = { id: string; fullName: string };
type VehicleDetail = VehicleOptionRow & { exteriorColor: string | null; notes: string | null; createdAt: Date; updatedAt: Date; vesselName?:string|null;partNumber?:string|null; customerRelationships: Array<{ id: string; vehicleId: string; customerId: string; endedAt: Date | null; createdById: string; customer: { id: string; type: string; displayName: string; phone: string | null; alternatePhone: string | null; nationalId: string | null; notes: string | null; trackingToken: string; createdAt: Date; updatedAt: Date } }> };
type HistoryRow = { id: string; actorId: string; occurredAt: Date; reason: string | null; actor: EmployeeName; fromLifecycle?:string|null;toLifecycle?:string;fromStatus?:ShipmentStatus|null;toStatus?:ShipmentStatus;previousValue?:Date|string|null;newValue?:string|null };
type StatusHistoryRow = HistoryRow & {fromStatus:ShipmentStatus|null;toStatus:ShipmentStatus};
type ShipmentCaseRow = CaseOptionRow & { lifecycleHistory: HistoryRow[]; handovers: Array<{ id: string; shipmentCaseId: string; recipientName: string; handedOverAt: Date; notes: string | null; createdById: string; createdAt: Date; createdBy: { fullName: string } }>; clearanceResponsibilityHistory: HistoryRow[]; etaHistory: HistoryRow[]; parkingHistory: HistoryRow[]; clearanceProcess: { id: string; identifier: string; completedAt: Date | null; steps: Array<{ completedAt: Date | null; isRequired: boolean }> } | null; statusHistory: StatusHistoryRow[]; transportLegs: Array<{ id: string; shipmentCaseId: string; mode: string; sequence: number; startedAt: Date | null; endedAt: Date | null; seaAssignment: { voyage: { identifier: string } | null } | null; roadAssignment: { trip: { destination: string } | null } | null }> };
type CaseDetail = ShipmentCaseRow & { vehicle: VehicleDetail; closedBy: { fullName: string } | null };
type VoyageDetail = VoyageListRow & { assignments: Array<{ id: string; voyageId: string; shipmentCaseId: string; actorId: string; assignedAt: Date; removedAt: Date | null; shipmentCase: CaseOptionRow & { vehicle: VehicleDetail } }> };
type CarrierDetail = CarrierListRow & { trips: Array<TripListRow & { _count: { assignments: number } }> };
type TripDetail = TripListRow & { carrier: CarrierListRow; assignments: Array<{ id: string; tripId: string; shipmentCaseId: string; actorId: string; assignedAt: Date; removedAt: Date | null; shipmentCase: CaseOptionRow & { vehicle: VehicleDetail } }> };
const list = <T>(items: T[], total: number, page: number, pageSize: number) => ({
  items,
  total,
  page,
  pageSize,
  totalPages: Math.ceil(total / pageSize),
});
const vehicleJson = `jsonb_build_object('id',v.id,'identifier',v.identifier,'vin',v.vin,'manufacturer',v.manufacturer,'model',v.model,'modelYear',v.model_year,'exteriorColor',v.exterior_color,'notes',v.notes,'createdAt',v.created_at,'updatedAt',v.updated_at)`;
const caseVesselJoin = `LEFT JOIN LATERAL (SELECT vs.vessel_name,vs.part_number::text AS part_number FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1) vessel ON true`;
const contains = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
function camelize<T>(value: T): T {
  if (Array.isArray(value)) return value.map(camelize) as T;
  if (value && typeof value === "object" && !(value instanceof Date))
    return Object.fromEntries(Object.entries(value).map(([key,item])=>[key.replace(/_([a-z])/g,(_,letter:string)=>letter.toUpperCase()),camelize(item)])) as T;
  return value;
}
async function pageQuery<T extends import("pg").QueryResultRow>(
  select: string, fromWhere: string, orderBy: string, values: unknown[], page: number, pageSize: number,
) {
  const [items,total] = await Promise.all([
    query<T>(`${select} ${fromWhere} ORDER BY ${orderBy} LIMIT $${values.length+1} OFFSET $${values.length+2}`,[...values,pageSize,(page-1)*pageSize]),
    query<{total:number}>(`SELECT count(*)::int AS total ${fromWhere}`,values),
  ]);
  return {items:items.rows,total:total.rows[0]?.total??0};
}
async function transitionBatchInTransaction(
  tx: PoolClient,
  ids: string[],
  toStatus: ShipmentStatusCode,
  actorId: string,
  reason?: string | null,
  allowAnyStatus = false,
) {
  const caseIds = [...new Set(ids)].sort();
  if (!caseIds.length) return [];
  const locked = await tx.query<{
      id: string;
      status: ShipmentStatus;
      lifecycle: string;
      clearanceResponsibility: ClearanceResponsibility | null;
    }>(`SELECT id,status,lifecycle,clearance_responsibility AS "clearanceResponsibility" FROM shipment_cases WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[caseIds]);
  if (locked.rows.length !== caseIds.length)
    throw new TransportError("NOT_FOUND", "One or more shipment cases were not found", 404);
  for (const current of locked.rows) {
    if (
      current.lifecycle !== "OPEN" ||
      (!allowAnyStatus && followingShipmentStatus(current.status) !== toStatus)
    ) {
      throw new TransportError(
        "INVALID_TRANSITION",
        `Transition from ${current.status} to ${toStatus} is not allowed`,
      );
    }
    if (toStatus === "IN_CLEARANCE" || toStatus === "CLEARED") {
      if (current.clearanceResponsibility !== "COMPANY")
        throw new TransportError(
          "COMPANY_CLEARANCE_REQUIRED",
          "Company clearance responsibility is required for this transition",
        );
      const process = await tx.query<{ completedAt: Date | null }>(`SELECT completed_at AS "completedAt" FROM clearance_processes WHERE shipment_case_id=$1`,[current.id]);
      if (!process.rowCount || (toStatus === "CLEARED" && !process.rows[0].completedAt))
        throw new TransportError(
          "CLEARANCE_INCOMPLETE",
          "A valid company clearance process is required for this status",
        );
    }
  }
  const rows=[];
  for (const current of locked.rows) {
    await tx.query(`UPDATE shipment_cases SET status=$2,updated_at=now() WHERE id=$1`,[current.id,toStatus]);
    const history=await tx.query(`INSERT INTO shipment_status_history (id,shipment_case_id,from_status,to_status,actor_id,reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,shipment_case_id AS "shipmentCaseId",occurred_at AS "occurredAt"`,[newId(),current.id,current.status,toStatus,actorId,reason??null]);
    rows.push(history.rows[0]);
  }
  return rows;
}
async function assignVoyageCasesInTransaction(
  tx: PoolClient,
  voyageId: string,
  caseIds: string[],
  actorId: string,
) {
  const ids = [...new Set(caseIds)].sort();
  if (!ids.length) return [];
  const locked = await tx.query(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[ids]);
  if (locked.rowCount !== ids.length)
    throw new TransportError("INELIGIBLE_CASE", "All cases must be open and received in Dubai");
  const cases = await tx.query<{id:string}>(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) AND lifecycle='OPEN' AND status='RECEIVED_IN_DUBAI'`,[ids]);
  if (cases.rowCount !== ids.length)
    throw new TransportError("INELIGIBLE_CASE", "All cases must be open and received in Dubai");
  const active = await tx.query(`SELECT 1 FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) AND ended_at IS NULL LIMIT 1`,[ids]);
  if (active.rowCount) throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
  const maxSequences = await tx.query<{shipmentCaseId:string;maxSequence:number|null}>(`SELECT shipment_case_id AS "shipmentCaseId",max(sequence)::int AS "maxSequence" FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) GROUP BY shipment_case_id`,[ids]);
  const assignments=[];
  for(const shipmentCaseId of ids) assignments.push((await tx.query(`INSERT INTO sea_voyage_case_assignments (id,voyage_id,shipment_case_id,actor_id) VALUES ($1,$2,$3,$4) RETURNING id,shipment_case_id AS "shipmentCaseId"`,[newId(),voyageId,shipmentCaseId,actorId])).rows[0]);
  const maxByCase = new Map(
    maxSequences.rows.map((row) => [row.shipmentCaseId, row.maxSequence ?? 0]),
  );
  for(const assignment of assignments) await tx.query(`INSERT INTO transport_legs (id,shipment_case_id,mode,sequence,sea_voyage_assignment_id) VALUES ($1,$2,'SEA',$3,$4)`,[newId(),assignment.shipmentCaseId,(maxByCase.get(assignment.shipmentCaseId)??0)+1,assignment.id]);
  return assignments;
}
async function createRoadAssignmentsInTransaction(
  tx: PoolClient,
  tripId: string,
  cases: { id: string }[],
  actorId: string,
) {
  const ids = cases.map((item) => item.id).sort();
  if (!ids.length) return [];
  const maxSequences = await tx.query<{shipmentCaseId:string;maxSequence:number|null}>(`SELECT shipment_case_id AS "shipmentCaseId",max(sequence)::int AS "maxSequence" FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) GROUP BY shipment_case_id`,[ids]);
  const assignments=[];
  for(const shipmentCaseId of ids) assignments.push((await tx.query(`INSERT INTO carrier_trip_case_assignments (id,trip_id,shipment_case_id,actor_id) VALUES ($1,$2,$3,$4) RETURNING id,shipment_case_id AS "shipmentCaseId"`,[newId(),tripId,shipmentCaseId,actorId])).rows[0]);
  const maxByCase = new Map(
    maxSequences.rows.map((row) => [row.shipmentCaseId, row.maxSequence ?? 0]),
  );
  for(const assignment of assignments) await tx.query(`INSERT INTO transport_legs (id,shipment_case_id,mode,sequence,carrier_trip_assignment_id) VALUES ($1,$2,'ROAD',$3,$4)`,[newId(),assignment.shipmentCaseId,(maxByCase.get(assignment.shipmentCaseId)??0)+1,assignment.id]);
  return assignments;
}
export const transportService = {
  async setCustomerVehiclesStatus(
    customerId: string,
    vehicleIds: string[],
    toStatus: ShipmentStatusCode,
    actorId: string,
    reason?: string | null,
  ) {
    const ids = [...new Set(vehicleIds)].sort();
    if (!ids.length) throw new TransportError("EMPTY_SELECTION", "At least one vehicle must be selected", 400);
    return withTransaction(async (tx) => {
      const customer = await tx.query(`SELECT id FROM customers WHERE id=$1 FOR UPDATE`, [customerId]);
      if (!customer.rowCount) throw new TransportError("CUSTOMER_NOT_FOUND", "Customer not found", 404);
      const vehicles = await tx.query<{ id: string }>(`SELECT id FROM vehicles WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`, [ids]);
      if (vehicles.rowCount !== ids.length)
        throw new TransportError("INELIGIBLE_VEHICLE", "Every selected vehicle must be current and eligible for this customer");
      const relationships = await tx.query<{ vehicleId: string }>(
        `SELECT vehicle_id AS "vehicleId" FROM vehicle_customer_relationships WHERE customer_id=$1 AND vehicle_id=ANY($2::text[]) AND ended_at IS NULL ORDER BY vehicle_id FOR UPDATE`,
        [customerId, ids],
      );
      if (relationships.rowCount !== ids.length)
        throw new TransportError("INELIGIBLE_VEHICLE", "Every selected vehicle must be current and eligible for this customer");
      const cases = await tx.query<{ id: string; vehicleId: string; status: ShipmentStatus }>(
        `SELECT id,vehicle_id AS "vehicleId",status FROM shipment_cases WHERE vehicle_id=ANY($1::text[]) AND lifecycle='OPEN' ORDER BY id FOR UPDATE`,
        [ids],
      );
      if (cases.rowCount !== ids.length || new Set(cases.rows.map((item) => item.vehicleId)).size !== ids.length)
        throw new TransportError("INELIGIBLE_VEHICLE", "Every selected vehicle must have one open shipment case");
      const unchanged = cases.rows.filter((item) => item.status === toStatus).map((item) => item.id);
      const changedIds = cases.rows.filter((item) => item.status !== toStatus).map((item) => item.id);
      const updated = await transitionBatchInTransaction(tx, changedIds, toStatus, actorId, reason, true);
      return { updated: updated.map((item) => item.shipmentCaseId), unchanged, skipped: [] as string[] };
    });
  },
  async updateClearanceResponsibility(
    id: string,
    value: ClearanceResponsibility,
    actorId: string,
    reason: string,
  ) {
    return withTransaction(async (tx) => {
      const result = await tx.query<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }>(`SELECT lifecycle,status,clearance_responsibility AS "clearanceResponsibility" FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const c = result.rows[0];
      if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN")
        throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.clearanceResponsibility === value)
        throw new TransportError(
          "NO_CHANGE",
          "Clearance responsibility is already set to this value",
        );
      if (
        value === "CUSTOMER" &&
        (c.status === "IN_CLEARANCE" ||
          c.status === "CLEARED" ||
          (await tx.query(`SELECT 1 FROM clearance_processes WHERE shipment_case_id=$1`,[id])).rowCount)
      )
        throw new TransportError(
          "CLEARANCE_STARTED",
          "Customer responsibility cannot be selected after company clearance has started",
        );
      if (
        value === "COMPANY" &&
        (await tx.query(`SELECT 1 FROM document_handovers WHERE shipment_case_id=$1`,[id])).rowCount
      )
        throw new TransportError(
          "HANDOVER_EXISTS",
          "Company responsibility cannot be selected after document handover",
        );
      await tx.query(`UPDATE shipment_cases SET clearance_responsibility=$2,updated_at=now() WHERE id=$1`,[id,value]);
      return (await tx.query(`INSERT INTO clearance_responsibility_history (id,shipment_case_id,previous_value,new_value,actor_id,reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,[newId(),id,c.clearanceResponsibility,value,actorId,reason])).rows[0];
    });
  },
  async recordHandover(
    id: string,
    input: {
      recipientName: string;
      handedOverAt: Date;
      notes?: string | null;
      closeCase?: boolean;
      closureReason?: string | null;
    },
    actorId: string,
  ) {
    return withTransaction(async (tx) => {
      const result = await tx.query<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }>(`SELECT lifecycle,status,clearance_responsibility AS "clearanceResponsibility" FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const c = result.rows[0];
      if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN")
        throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (
        c.status !== "ARRIVED_BEHIND_FENCE" &&
        c.status !== "IN_CLEARANCE" &&
        c.status !== "CLEARED"
      )
        throw new TransportError("NOT_ARRIVED", "Document handover requires behind-fence arrival");
      if (!c.clearanceResponsibility)
        throw new TransportError(
          "RESPONSIBILITY_REQUIRED",
          "Set clearance responsibility before document handover",
        );
      if (
        c.clearanceResponsibility === "COMPANY" &&
        (c.status !== "CLEARED" ||
          !(await tx.query(`SELECT 1 FROM clearance_processes WHERE shipment_case_id=$1 AND completed_at IS NOT NULL`, [id])).rowCount)
      )
        throw new TransportError(
          "CLEARANCE_INCOMPLETE",
          "Company clearance must be completed before document handover",
        );
      if ((await tx.query(`SELECT 1 FROM document_handovers WHERE shipment_case_id=$1`, [id])).rowCount)
        throw new TransportError(
          "DUPLICATE_HANDOVER",
          "Document handover has already been recorded",
        );
      const { closeCase, closureReason, ...handoverInput } = input;
      const handover = (await tx.query(`INSERT INTO document_handovers (id,shipment_case_id,recipient_name,handed_over_at,notes,created_by_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [newId(),id,handoverInput.recipientName,handoverInput.handedOverAt,handoverInput.notes??null,actorId])).rows[0];
      if (closeCase) {
        await tx.query(`UPDATE shipment_cases SET lifecycle='CLOSED',closed_at=now(),closed_by_id=$2,closure_reason=$3,updated_at=now() WHERE id=$1`,[id,actorId,closureReason??null]);
        await tx.query(`INSERT INTO shipment_case_lifecycle_history (id,shipment_case_id,from_lifecycle,to_lifecycle,actor_id,reason) VALUES ($1,$2,'OPEN','CLOSED',$3,$4)`,[newId(),id,actorId,closureReason??null]);
      }
      return handover;
    });
  },
  async closeCase(id: string, actorId: string, reason?: string | null) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }>(`SELECT lifecycle,status,clearance_responsibility AS "clearanceResponsibility" FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const c = rows.rows[0];
      if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN")
        throw new TransportError("DUPLICATE_CLOSURE", "Shipment case is already closed");
      if (c.status !== "ARRIVED_BEHIND_FENCE" && c.status !== "CLEARED")
        throw new TransportError(
          "NOT_ARRIVED",
          "Shipment case must arrive behind the customs fence before closure",
        );
      if (!c.clearanceResponsibility)
        throw new TransportError(
          "RESPONSIBILITY_REQUIRED",
          "Set clearance responsibility before closure",
        );
      if (!(await tx.query(`SELECT 1 FROM document_handovers WHERE shipment_case_id=$1`,[id])).rowCount)
        throw new TransportError(
          "HANDOVER_REQUIRED",
          "Document handover is required before closure",
        );
      if (
        c.clearanceResponsibility === "COMPANY" &&
        (c.status !== "CLEARED" ||
          !(await tx.query(`SELECT 1 FROM clearance_processes WHERE shipment_case_id=$1 AND completed_at IS NOT NULL`,[id])).rowCount)
      )
        throw new TransportError(
          "CLEARANCE_INCOMPLETE",
          "Company clearance must be completed before closure",
        );
      const updated = await tx.query(`UPDATE shipment_cases SET lifecycle='CLOSED',closed_at=now(),closed_by_id=$2,closure_reason=$3,updated_at=now() WHERE id=$1 RETURNING *`,[id,actorId,reason??null]);
      await tx.query(`INSERT INTO shipment_case_lifecycle_history (id,shipment_case_id,from_lifecycle,to_lifecycle,actor_id,reason) VALUES ($1,$2,'OPEN','CLOSED',$3,$4)`,[newId(),id,actorId,reason??null]);
      return updated.rows[0];
    });
  },
  async reopenCase(id: string, actorId: string, reason: string) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ lifecycle: string; vehicleId: string }>(`SELECT lifecycle,vehicle_id AS "vehicleId" FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const current = rows.rows[0];
      if (!current) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (current.lifecycle !== "CLOSED")
        throw new TransportError("CASE_OPEN", "Shipment case is already open");
      await tx.query(`SELECT id FROM vehicles WHERE id=$1 FOR UPDATE`,[current.vehicleId]);
      const existing = await tx.query(`SELECT id FROM shipment_cases WHERE vehicle_id=$1 AND lifecycle='OPEN' AND id<>$2`,[current.vehicleId,id]);
      if (existing.rowCount)
        throw new TransportError(
          "VEHICLE_ALREADY_IN_CASE",
          "The vehicle already has another open shipment case",
        );
      const updated = await tx.query(`UPDATE shipment_cases SET lifecycle='OPEN',closed_at=NULL,closed_by_id=NULL,closure_reason=NULL,updated_at=now() WHERE id=$1 RETURNING *`,[id]);
      await tx.query(`INSERT INTO shipment_case_lifecycle_history (id,shipment_case_id,from_lifecycle,to_lifecycle,actor_id,reason) VALUES ($1,$2,'CLOSED','OPEN',$3,$4)`,[newId(),id,actorId,reason]);
      return updated.rows[0];
    });
  },
  async reviseEta(id: string, value: Date, actorId: string, reason?: string | null) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ lifecycle: string; status: ShipmentStatus; estimatedArrivalAt: Date | null }>(`SELECT lifecycle,status,estimated_arrival_at AS "estimatedArrivalAt" FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const c = rows.rows[0];
      if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN")
        throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.status === "CLEARED")
        throw new TransportError("CASE_COMPLETE", "ETA cannot be changed after clearance");
      await tx.query(`UPDATE shipment_cases SET estimated_arrival_at=$2,updated_at=now() WHERE id=$1`,[id,value]);
      return (await tx.query(`INSERT INTO shipment_eta_history (id,shipment_case_id,previous_value,new_value,actor_id,reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,[newId(),id,c.estimatedArrivalAt,value,actorId,reason??null])).rows[0];
    });
  },
  async reviseParking(id: string, value: string, actorId: string, reason?: string | null) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ lifecycle: string; status: ShipmentStatus }>(`SELECT lifecycle,status FROM shipment_cases WHERE id=$1 FOR UPDATE`,[id]);
      const c = rows.rows[0];
      if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN")
        throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (
        c.status !== "ARRIVED_BEHIND_FENCE" &&
        c.status !== "IN_CLEARANCE" &&
        c.status !== "CLEARED"
      )
        throw new TransportError(
          "NOT_ARRIVED",
          "Parking location can only be recorded after behind-fence arrival",
        );
      const previous = (await tx.query<{ newValue: string | null }>(`SELECT new_value AS "newValue" FROM shipment_parking_history WHERE shipment_case_id=$1 ORDER BY occurred_at DESC LIMIT 1`,[id])).rows[0];
      if (previous && !reason?.trim())
        throw new TransportError(
          "CORRECTION_REASON_REQUIRED",
          "A reason is required when correcting a parking location",
          400,
        );
      return (await tx.query(`INSERT INTO shipment_parking_history (id,shipment_case_id,previous_value,new_value,actor_id,reason) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,[newId(),id,previous?.newValue??null,value,actorId,reason??null])).rows[0];
    });
  },
  async transitionInTransaction(
    tx: PoolClient,
    id: string,
    toStatus: ShipmentStatusCode,
    actorId: string,
    reason?: string | null,
    allowAnyStatus = false,
  ) {
    const [history] = await transitionBatchInTransaction(
      tx,
      [id],
      toStatus,
      actorId,
      reason,
      allowAnyStatus,
    );
    return history;
  },
  async createCase(data: CaseInput, actorId: string) {
    return withTransaction(async (tx) => {
      const { vehicleId, ...caseData } = data;
      const vehicles = await tx.query(`SELECT id FROM vehicles WHERE id=$1 FOR UPDATE`,[vehicleId]);
      if (!vehicles.rowCount)
        throw new TransportError("VEHICLE_NOT_FOUND", "The selected vehicle was not found", 404);
      const openCase = await tx.query(`SELECT id FROM shipment_cases WHERE vehicle_id=$1 AND lifecycle='OPEN'`,[vehicleId]);
      if (openCase.rowCount)
        throw new TransportError(
          "VEHICLE_ALREADY_IN_CASE",
          "The vehicle already has an open shipment case",
        );
      const record = (await tx.query(`INSERT INTO shipment_cases (id,identifier,vehicle_id,vehicle_assigned_by_id,status,estimated_arrival_at,clearance_responsibility,notes,updated_at) VALUES ($1,$2,$3,$4,'RECEIVED_IN_DUBAI',$5,$6,$7,now()) RETURNING id,identifier,vehicle_id AS "vehicleId",lifecycle,status,estimated_arrival_at AS "estimatedArrivalAt",clearance_responsibility AS "clearanceResponsibility",notes,created_at AS "createdAt",updated_at AS "updatedAt"`,[newId(),await nextTransportIdentifier(tx,"shipmentCase"),vehicleId,actorId,caseData.estimatedArrivalAt??null,caseData.clearanceResponsibility??null,caseData.notes??null])).rows[0];
      await tx.query(`INSERT INTO shipment_status_history (id,shipment_case_id,to_status,actor_id,reason) VALUES ($1,$2,$3,$4,$5)`,[newId(),record.id,record.status,actorId,"Shipment case created"]);
      if (data.clearanceResponsibility)
        await tx.query(`INSERT INTO clearance_responsibility_history (id,shipment_case_id,new_value,actor_id,reason) VALUES ($1,$2,$3,$4,$5)`,[newId(),record.id,data.clearanceResponsibility,actorId,"Selected when case was created"]);
      record.vehicle=(await tx.query(`SELECT id,identifier,vin,manufacturer,model,model_year AS "modelYear",exterior_color AS "exteriorColor",notes,created_at AS "createdAt",updated_at AS "updatedAt" FROM vehicles WHERE id=$1`,[vehicleId])).rows[0];
      return record;
    });
  },
  async listCases(q: string, page: number, pageSize: number, filters:{vesselName?:string;partNumber?:string}={}) {
    const values:unknown[]=[];const clauses:string[]=[];
    if(q){values.push(contains(q));clauses.push(`(s.identifier ILIKE $${values.length} OR v.vin ILIKE $${values.length} OR v.identifier ILIKE $${values.length} OR vessel.vessel_name ILIKE $${values.length} OR vessel.part_number ILIKE $${values.length})`);}
    if(filters.vesselName){values.push(filters.vesselName);clauses.push(`vessel.vessel_name=$${values.length}`);}
    if(filters.partNumber){values.push(filters.partNumber);clauses.push(`vessel.part_number=$${values.length}`);}
    const where=clauses.length?`WHERE ${clauses.join(" AND ")}`:"";
    const {items,total}=await pageQuery<CaseOptionRow>(`SELECT s.id,s.identifier,s.vehicle_id AS "vehicleId",s.vehicle_assigned_by_id AS "vehicleAssignedById",s.lifecycle,s.status,s.estimated_arrival_at AS "estimatedArrivalAt",s.port_entry_at AS "portEntryAt",s.clearance_responsibility AS "clearanceResponsibility",s.notes,s.closed_at AS "closedAt",s.closed_by_id AS "closedById",s.closure_reason AS "closureReason",s.created_at AS "createdAt",s.updated_at AS "updatedAt",vessel.vessel_name AS "vesselName",vessel.part_number AS "partNumber",${vehicleJson} AS vehicle`,`FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id ${caseVesselJoin} ${where}`,`s.updated_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  async selectableVehicles(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];
    const where=`WHERE NOT EXISTS (SELECT 1 FROM shipment_cases s WHERE s.vehicle_id=v.id AND s.lifecycle='OPEN')${q?` AND (v.vin ILIKE $1 OR v.manufacturer ILIKE $1 OR v.model ILIKE $1 OR latest.vessel_name ILIKE $1 OR latest.part_number ILIKE $1)`:``}`;
    const vehicleVesselJoin=`LEFT JOIN LATERAL (SELECT vs.vessel_name,vs.part_number::text AS part_number FROM shipment_cases sc JOIN LATERAL (SELECT a.vessel_shipment_id FROM vessel_shipment_case_assignments a WHERE a.shipment_case_id=sc.id ORDER BY a.assigned_at DESC,a.id DESC LIMIT 1) a ON true JOIN vessel_shipments vs ON vs.id=a.vessel_shipment_id WHERE sc.vehicle_id=v.id ORDER BY CASE WHEN sc.lifecycle='OPEN' THEN 0 ELSE 1 END,sc.created_at DESC,sc.id DESC LIMIT 1) latest ON true`;
    const {items,total}=await pageQuery<VehicleOptionRow>(`SELECT v.id,v.identifier,v.vin,v.manufacturer,v.model,v.model_year AS "modelYear",latest.vessel_name AS "vesselName",latest.part_number AS "partNumber"`,`FROM vehicles v ${vehicleVesselJoin} ${where}`,`v.created_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  async searchableVehicles(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];
    const where=q?`WHERE (v.identifier ILIKE $1 OR v.vin ILIKE $1 OR v.manufacturer ILIKE $1 OR v.model ILIKE $1 OR latest.vessel_name ILIKE $1 OR latest.part_number ILIKE $1)`:``;
    const vehicleVesselJoin=`LEFT JOIN LATERAL (SELECT vs.vessel_name,vs.part_number::text AS part_number FROM shipment_cases sc JOIN LATERAL (SELECT a.vessel_shipment_id FROM vessel_shipment_case_assignments a WHERE a.shipment_case_id=sc.id ORDER BY a.assigned_at DESC,a.id DESC LIMIT 1) a ON true JOIN vessel_shipments vs ON vs.id=a.vessel_shipment_id WHERE sc.vehicle_id=v.id ORDER BY CASE WHEN sc.lifecycle='OPEN' THEN 0 ELSE 1 END,sc.created_at DESC,sc.id DESC LIMIT 1) latest ON true`;
    const {items,total}=await pageQuery<VehicleOptionRow>(`SELECT v.id,v.identifier,v.vin,v.manufacturer,v.model,latest.vessel_name AS "vesselName",latest.part_number AS "partNumber"`,`FROM vehicles v ${vehicleVesselJoin} ${where}`,`v.created_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  async selectableTripCases(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];
    const where=`WHERE s.lifecycle='OPEN' AND s.status IN ('READY_FOR_LOADING_AT_LENGEH','WAITING_FOR_CARRIER') AND NOT EXISTS (SELECT 1 FROM transport_legs l WHERE l.shipment_case_id=s.id AND l.ended_at IS NULL)${q?` AND (s.identifier ILIKE $1 OR v.vin ILIKE $1 OR v.identifier ILIKE $1 OR vessel.vessel_name ILIKE $1 OR vessel.part_number ILIKE $1)`:``}`;
    const {items,total}=await pageQuery<CaseOptionRow>(`SELECT s.id,s.identifier,s.vehicle_id AS "vehicleId",s.vehicle_assigned_by_id AS "vehicleAssignedById",s.lifecycle,s.status,s.estimated_arrival_at AS "estimatedArrivalAt",s.port_entry_at AS "portEntryAt",s.clearance_responsibility AS "clearanceResponsibility",s.notes,s.closed_at AS "closedAt",s.closed_by_id AS "closedById",s.closure_reason AS "closureReason",s.created_at AS "createdAt",s.updated_at AS "updatedAt",vessel.vessel_name AS "vesselName",vessel.part_number AS "partNumber",${vehicleJson} AS vehicle`,`FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id ${caseVesselJoin} ${where}`,`s.updated_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  async selectableVoyageCases(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];
    const where=`WHERE s.lifecycle='OPEN' AND s.status='RECEIVED_IN_DUBAI' AND NOT EXISTS (SELECT 1 FROM transport_legs l WHERE l.shipment_case_id=s.id AND l.ended_at IS NULL)${q?` AND (s.identifier ILIKE $1 OR v.vin ILIKE $1 OR v.identifier ILIKE $1 OR vessel.vessel_name ILIKE $1 OR vessel.part_number ILIKE $1)`:``}`;
    const {items,total}=await pageQuery<CaseOptionRow>(`SELECT s.id,s.identifier,s.vehicle_id AS "vehicleId",s.vehicle_assigned_by_id AS "vehicleAssignedById",s.lifecycle,s.status,s.estimated_arrival_at AS "estimatedArrivalAt",s.port_entry_at AS "portEntryAt",s.clearance_responsibility AS "clearanceResponsibility",s.notes,s.closed_at AS "closedAt",s.closed_by_id AS "closedById",s.closure_reason AS "closureReason",s.created_at AS "createdAt",s.updated_at AS "updatedAt",vessel.vessel_name AS "vesselName",vessel.part_number AS "partNumber",${vehicleJson} AS vehicle`,`FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id ${caseVesselJoin} ${where}`,`s.updated_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  getCase(id: string): Promise<CaseDetail | null> {
    return query<{result: Record<string,unknown>}>(`SELECT to_jsonb(s)||jsonb_build_object(
      'vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),
      'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),
      'vehicle',to_jsonb(v)||jsonb_build_object('customerRelationships',COALESCE((SELECT jsonb_agg(to_jsonb(r)||jsonb_build_object('customer',to_jsonb(c))) FROM (SELECT * FROM vehicle_customer_relationships WHERE vehicle_id=v.id AND ended_at IS NULL LIMIT 1) r JOIN customers c ON c.id=r.customer_id),'[]'::jsonb)),
      'closedBy',(SELECT jsonb_build_object('fullName',e.full_name) FROM employees e WHERE e.id=s.closed_by_id),
      'lifecycleHistory',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('actor',jsonb_build_object('fullName',e.full_name)) ORDER BY h.occurred_at) FROM shipment_case_lifecycle_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'handovers',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('createdBy',jsonb_build_object('fullName',e.full_name)) ORDER BY h.created_at) FROM document_handovers h JOIN employees e ON e.id=h.created_by_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'clearanceResponsibilityHistory',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('actor',jsonb_build_object('fullName',e.full_name)) ORDER BY h.occurred_at) FROM clearance_responsibility_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'etaHistory',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('actor',jsonb_build_object('fullName',e.full_name)) ORDER BY h.occurred_at) FROM shipment_eta_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'parkingHistory',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('actor',jsonb_build_object('fullName',e.full_name)) ORDER BY h.occurred_at) FROM shipment_parking_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'clearanceProcess',(SELECT to_jsonb(cp)||jsonb_build_object('steps',COALESCE((SELECT jsonb_agg(jsonb_build_object('completedAt',sp.completed_at,'isRequired',sp.is_required)) FROM clearance_step_progress sp WHERE sp.clearance_process_id=cp.id),'[]'::jsonb)) FROM clearance_processes cp WHERE cp.shipment_case_id=s.id),
      'statusHistory',COALESCE((SELECT jsonb_agg(to_jsonb(h)||jsonb_build_object('actor',jsonb_build_object('fullName',e.full_name)) ORDER BY h.occurred_at) FROM shipment_status_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id),'[]'::jsonb),
      'transportLegs',COALESCE((SELECT jsonb_agg(to_jsonb(l)||jsonb_build_object('seaAssignment',CASE WHEN sa.id IS NULL THEN NULL ELSE to_jsonb(sa)||jsonb_build_object('voyage',to_jsonb(sv)) END,'roadAssignment',CASE WHEN ra.id IS NULL THEN NULL ELSE to_jsonb(ra)||jsonb_build_object('trip',to_jsonb(ct)||jsonb_build_object('carrier',to_jsonb(car))) END) ORDER BY l.sequence) FROM transport_legs l LEFT JOIN sea_voyage_case_assignments sa ON sa.id=l.sea_voyage_assignment_id LEFT JOIN sea_voyages sv ON sv.id=sa.voyage_id LEFT JOIN carrier_trip_case_assignments ra ON ra.id=l.carrier_trip_assignment_id LEFT JOIN carrier_trips ct ON ct.id=ra.trip_id LEFT JOIN carriers car ON car.id=ct.carrier_id WHERE l.shipment_case_id=s.id),'[]'::jsonb)
    ) AS result FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id WHERE s.id=$1`,[id]).then(result=>result.rows[0]?camelize(result.rows[0].result) as unknown as CaseDetail:null);
  },
  async transition(id: string, toStatus: ShipmentStatusCode, actorId: string, reason?: string | null) {
    return withTransaction((tx) =>
      this.transitionInTransaction(tx, id, toStatus, actorId, reason),
    );
  },
  async setStatus(id: string, toStatus: ShipmentStatusCode, actorId: string, reason?: string | null) {
    return withTransaction((tx) =>
      this.transitionInTransaction(tx, id, toStatus, actorId, reason, true),
    );
  },
  async transitionEligible(
    ids: string[],
    toStatus: ShipmentStatusCode,
    actorId: string,
    reason?: string | null,
  ) {
    const updated: string[] = [];
    const skipped: string[] = [];
    for (let offset = 0; offset < ids.length; offset += 50) {
      for (const id of ids.slice(offset, offset + 50)) {
        try {
          await this.transition(id, toStatus, actorId, reason);
          updated.push(id);
        } catch (error) {
          if (
            error instanceof TransportError &&
            ["INVALID_TRANSITION", "COMPANY_CLEARANCE_REQUIRED", "NOT_FOUND"].includes(error.code)
          )
            skipped.push(id);
          else throw error;
        }
      }
    }
    return { updated, skipped };
  },
  async setStatusEligible(
    ids: string[],
    toStatus: ShipmentStatusCode,
    actorId: string,
    reason?: string | null,
  ) {
    const updated: string[] = [];
    const skipped: string[] = [];
    for (let offset = 0; offset < ids.length; offset += 50) {
      for (const id of ids.slice(offset, offset + 50)) {
        try {
          await this.setStatus(id, toStatus, actorId, reason);
          updated.push(id);
        } catch (error) {
          if (
            error instanceof TransportError &&
            [
              "INVALID_TRANSITION",
              "COMPANY_CLEARANCE_REQUIRED",
              "CLEARANCE_INCOMPLETE",
              "NOT_FOUND",
            ].includes(error.code)
          )
            skipped.push(id);
          else throw error;
        }
      }
    }
    return { updated, skipped };
  },
  statusHistory(id: string) {
    return query(`SELECT h.id,h.shipment_case_id AS "shipmentCaseId",h.from_status AS "fromStatus",h.to_status AS "toStatus",h.actor_id AS "actorId",h.reason,h.occurred_at AS "occurredAt",jsonb_build_object('fullName',e.full_name) AS actor FROM shipment_status_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=$1 ORDER BY h.occurred_at ASC`,[id]).then(result=>result.rows);
  },
  async createVoyage(data: VoyageInput, actorId?: string) {
    return withTransaction(async (tx) => {
      const { shipmentCaseIds, ...voyageData } = data;
      const voyage = (await tx.query(`INSERT INTO sea_voyages (id,identifier,vessel_name,estimated_departure_at,actual_departure_at,estimated_arrival_at,actual_arrival_at,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING *`,[newId(),await nextTransportIdentifier(tx,"voyage"),voyageData.vesselName,voyageData.estimatedDepartureAt,voyageData.actualDepartureAt??null,voyageData.estimatedArrivalAt,voyageData.actualArrivalAt??null,voyageData.notes??null])).rows[0];
      if (shipmentCaseIds?.length) {
        if (!actorId)
          throw new TransportError(
            "ACTOR_REQUIRED",
            "An employee is required to assign voyage cases",
            401,
          );
        await assignVoyageCasesInTransaction(tx, voyage.id, shipmentCaseIds, actorId);
      }
      return camelize(voyage);
    });
  },
  async updateVoyage(
    id: string,
    data: {
      vesselName?: string;
      estimatedDepartureAt?: Date;
      estimatedArrivalAt?: Date;
      shipmentCaseIds?: string[];
      notes?: string | null;
    },
    actorId: string,
  ) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ actualDepartureAt: Date | null }>(`SELECT actual_departure_at AS "actualDepartureAt" FROM sea_voyages WHERE id=$1 FOR UPDATE`,[id]);
      const current = rows.rows[0];
      if (!current) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (
        current.actualDepartureAt &&
        (data.vesselName ||
          data.estimatedDepartureAt ||
          data.estimatedArrivalAt ||
          data.shipmentCaseIds?.length)
      )
        throw new TransportError(
          "VOYAGE_DEPARTED",
          "Voyage details and manifest cannot change after departure",
        );
      const { shipmentCaseIds, ...voyageData } = data;
      const columns={vesselName:"vessel_name",estimatedDepartureAt:"estimated_departure_at",estimatedArrivalAt:"estimated_arrival_at",notes:"notes"} as const;
      const values:unknown[]=[];const sets:string[]=[];
      for(const key of Object.keys(columns) as (keyof typeof columns)[]) if(voyageData[key]!==undefined){values.push(voyageData[key]);sets.push(`${columns[key]}=$${values.length}`)}
      values.push(id);
      const updated = await tx.query(`UPDATE sea_voyages SET ${sets.length?`${sets.join(",")},`:""}updated_at=now() WHERE id=$${values.length} RETURNING *`,values);
      if (shipmentCaseIds?.length)
        await assignVoyageCasesInTransaction(tx, id, shipmentCaseIds, actorId);
      return camelize(updated.rows[0]);
    });
  },
  async removeVoyageAssignment(voyageId: string, assignmentId: string) {
    return withTransaction(async (tx) => {
      const voyages = await tx.query<{actualDepartureAt:Date|null}>(`SELECT actual_departure_at AS "actualDepartureAt" FROM sea_voyages WHERE id=$1 FOR UPDATE`,[voyageId]);
      if (!voyages.rows[0]) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (voyages.rows[0].actualDepartureAt)
        throw new TransportError(
          "VOYAGE_DEPARTED",
          "Assignments can only be removed before departure",
        );
      const assignment = await tx.query<{id:string;status:ShipmentStatus}>(`SELECT a.id,s.status FROM sea_voyage_case_assignments a JOIN shipment_cases s ON s.id=a.shipment_case_id WHERE a.id=$1 AND a.voyage_id=$2 AND a.removed_at IS NULL FOR UPDATE OF a,s`,[assignmentId,voyageId]);
      if (!assignment.rows[0]) throw new TransportError("NOT_FOUND", "Active assignment not found", 404);
      if (assignment.rows[0].status !== "RECEIVED_IN_DUBAI")
        throw new TransportError(
          "ALREADY_LOADED",
          "A loaded case cannot be removed from the voyage",
        );
      const at = new Date();
      await tx.query(`UPDATE sea_voyage_case_assignments SET removed_at=$2 WHERE id=$1`,[assignmentId,at]);
      await tx.query(`UPDATE transport_legs SET ended_at=$2 WHERE sea_voyage_assignment_id=$1 AND ended_at IS NULL`,[assignmentId,at]);
      return { id: assignmentId, removedAt: at };
    });
  },
  async listVoyages(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];const where=q?`WHERE v.identifier ILIKE $1 OR v.vessel_name ILIKE $1`:``;
    const {items,total}=await pageQuery<VoyageListRow>(`SELECT v.id,v.identifier,v.vessel_name AS "vesselName",v.origin_port AS "originPort",v.destination_port AS "destinationPort",v.estimated_departure_at AS "estimatedDepartureAt",v.actual_departure_at AS "actualDepartureAt",v.estimated_arrival_at AS "estimatedArrivalAt",v.actual_arrival_at AS "actualArrivalAt",v.notes,v.created_at AS "createdAt",v.updated_at AS "updatedAt",(SELECT count(*)::int FROM sea_voyage_case_assignments a WHERE a.voyage_id=v.id AND a.removed_at IS NULL) AS "vehicleCount",COALESCE((SELECT jsonb_agg(jsonb_build_object('id',a.id)) FROM sea_voyage_case_assignments a WHERE a.voyage_id=v.id AND a.removed_at IS NULL),'[]'::jsonb) AS assignments`,`FROM sea_voyages v ${where}`,`v.created_at DESC`,values,page,pageSize);
    return list(items,total,page,pageSize);
  },
  getVoyage(id: string): Promise<VoyageDetail | null> {
    return query<{result:Record<string,unknown>}>(`SELECT to_jsonb(v)||jsonb_build_object('assignments',COALESCE((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('shipmentCase',to_jsonb(s)||jsonb_build_object('vehicle',to_jsonb(vh))) ORDER BY a.assigned_at) FROM sea_voyage_case_assignments a JOIN shipment_cases s ON s.id=a.shipment_case_id JOIN vehicles vh ON vh.id=s.vehicle_id WHERE a.voyage_id=v.id),'[]'::jsonb)) AS result FROM sea_voyages v WHERE v.id=$1`,[id]).then(r=>r.rows[0]?camelize(r.rows[0].result) as unknown as VoyageDetail:null);
  },
  async recordVoyageLoading(id: string, actorId: string) {
    return withTransaction(async (tx) => {
      const voyages = await tx.query<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }>(`SELECT actual_departure_at AS "actualDepartureAt",actual_arrival_at AS "actualArrivalAt" FROM sea_voyages WHERE id=$1 FOR UPDATE`,[id]);
      if (!voyages.rows[0]) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (voyages.rows[0].actualDepartureAt || voyages.rows[0].actualArrivalAt)
        throw new TransportError("VOYAGE_DEPARTED", "Loading cannot be recorded after departure");
      const assignments = await tx.query<{ shipmentCaseId: string }>(`SELECT shipment_case_id AS "shipmentCaseId" FROM sea_voyage_case_assignments WHERE voyage_id=$1 AND removed_at IS NULL`,[id]);
      if (!assignments.rowCount)
        throw new TransportError("EMPTY_MANIFEST", "Cannot load an empty voyage");
      await transitionBatchInTransaction(
        tx,
        assignments.rows.map((a) => a.shipmentCaseId),
        "LOADED_ON_VESSEL",
        actorId,
        "Vessel loading confirmed",
      );
      return { loadedCount: assignments.rowCount };
    });
  },
  async assignVoyage(id: string, caseIds: string[], actorId: string) {
    return withTransaction(async (tx) => {
      const voyages = await tx.query<{actualDepartureAt:Date|null}>(`SELECT actual_departure_at AS "actualDepartureAt" FROM sea_voyages WHERE id=$1 FOR UPDATE`,[id]);
      if (!voyages.rows[0]) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (voyages.rows[0].actualDepartureAt)
        throw new TransportError("VOYAGE_DEPARTED", "Cannot assign to a departed voyage");
      return assignVoyageCasesInTransaction(tx, id, caseIds, actorId);
    });
  },
  async updateVoyageMilestones(
    id: string,
    departure: Date | null | undefined,
    arrival: Date | null | undefined,
    actorId: string,
  ) {
    return withTransaction(async (tx) => {
      const voyages = await tx.query<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }>(`SELECT actual_departure_at AS "actualDepartureAt",actual_arrival_at AS "actualArrivalAt" FROM sea_voyages WHERE id=$1 FOR UPDATE`,[id]);
      const current = voyages.rows[0];
      if (!current) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (departure && current.actualDepartureAt)
        throw new TransportError("ALREADY_DEPARTED", "Voyage departure is already recorded");
      if (arrival && (!current.actualDepartureAt || current.actualArrivalAt))
        throw new TransportError(
          "INVALID_ARRIVAL",
          "Record departure first; arrival can only be recorded once",
        );
      if (arrival && current.actualDepartureAt && arrival < current.actualDepartureAt)
        throw new TransportError("INVALID_ARRIVAL", "Arrival cannot precede departure");
      if (
        (departure === null && current.actualDepartureAt) ||
        (arrival === null && current.actualArrivalAt)
      )
        throw new TransportError(
          "INVALID_MILESTONE_CORRECTION",
          "Recorded milestones cannot be cleared",
        );
      const assignments = await tx.query<{ id: string; shipmentCaseId: string }>(`SELECT id,shipment_case_id AS "shipmentCaseId" FROM sea_voyage_case_assignments WHERE voyage_id=$1 AND removed_at IS NULL`,[id]);
      if ((departure || arrival) && !assignments.rowCount)
        throw new TransportError("EMPTY_MANIFEST", "Cannot record a milestone for an empty voyage");
      const voyage = await tx.query(`UPDATE sea_voyages SET actual_departure_at=COALESCE($2,actual_departure_at),actual_arrival_at=COALESCE($3,actual_arrival_at),updated_at=now() WHERE id=$1 RETURNING *`,[id,departure??null,arrival??null]);
      if (departure)
        await transitionBatchInTransaction(
          tx,
          assignments.rows.map((a) => a.shipmentCaseId),
          "AT_SEA",
          actorId,
          "Voyage departure",
        );
      if (arrival) {
        await transitionBatchInTransaction(
          tx,
          assignments.rows.map((a) => a.shipmentCaseId),
          "QUEUED_FOR_UNLOADING",
          actorId,
          "Arrival at Bandar Lengeh; queued for unloading",
        );
        await tx.query(`UPDATE transport_legs SET ended_at=now() WHERE sea_voyage_assignment_id=ANY($1::text[]) AND ended_at IS NULL`,[assignments.rows.map(a=>a.id)]);
      }
      return voyage.rows[0];
    });
  },
  async createCarrier(data: CarrierInput) {
    return withTransaction(async tx => camelize((await tx.query(`INSERT INTO carriers (id,identifier,registration_plate,driver_name,driver_phone,capacity,is_active,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING *`,[newId(),await nextTransportIdentifier(tx,"carrier"),data.registrationPlate,data.driverName,data.driverPhone??null,data.capacity,data.isActive,data.notes??null])).rows[0]));
  },
  async listCarriers(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];const where=q?`WHERE c.identifier ILIKE $1 OR c.registration_plate ILIKE $1 OR c.driver_name ILIKE $1`:``;
    const {items,total}=await pageQuery<CarrierListRow>(`SELECT c.id,c.identifier,c.registration_plate AS "registrationPlate",c.driver_name AS "driverName",c.driver_phone AS "driverPhone",c.capacity,c.is_active AS "isActive",c.notes,c.created_at AS "createdAt",c.updated_at AS "updatedAt"`,`FROM carriers c ${where}`,`c.created_at DESC`,values,page,pageSize);
    return list(items.map(camelize),total,page,pageSize);
  },
  async selectableCarriers(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];const where=`WHERE c.is_active=true${q?` AND (c.identifier ILIKE $1 OR c.registration_plate ILIKE $1 OR c.driver_name ILIKE $1)`:``}`;
    const {items,total}=await pageQuery<CarrierListRow>(`SELECT c.id,c.identifier,c.registration_plate AS "registrationPlate",c.driver_name AS "driverName",c.driver_phone AS "driverPhone",c.capacity,c.is_active AS "isActive",c.notes,c.created_at AS "createdAt",c.updated_at AS "updatedAt"`,`FROM carriers c ${where}`,`c.created_at DESC`,values,page,pageSize);
    return list(items.map(camelize),total,page,pageSize);
  },
  getCarrier(id: string): Promise<CarrierDetail | null> {
    return query<{result:Record<string,unknown>}>(`SELECT to_jsonb(c)||jsonb_build_object('trips',COALESCE((SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('_count',jsonb_build_object('assignments',(SELECT count(*)::int FROM carrier_trip_case_assignments a WHERE a.trip_id=t.id)))) FROM carrier_trips t WHERE t.carrier_id=c.id),'[]'::jsonb)) AS result FROM carriers c WHERE c.id=$1`,[id]).then(r=>r.rows[0]?camelize(r.rows[0].result) as unknown as CarrierDetail:null);
  },
  async updateCarrier(id: string, data: Partial<CarrierInput>) {
    const columns={registrationPlate:"registration_plate",driverName:"driver_name",driverPhone:"driver_phone",capacity:"capacity",isActive:"is_active",notes:"notes"} as const;const values:unknown[]=[];const sets:string[]=[];
    for(const key of Object.keys(columns) as (keyof typeof columns)[])if(data[key]!==undefined){values.push(data[key]);sets.push(`${columns[key]}=$${values.length}`)}
    if(!sets.length)return this.getCarrier(id);
    values.push(id);const updated=await query(`UPDATE carriers SET ${sets.join(",")},updated_at=now() WHERE id=$${values.length} RETURNING *`,values);
    if(!updated.rowCount)throw new TransportError("NOT_FOUND","Carrier not found",404);
    return camelize(updated.rows[0]);
  },
  async removeTripAssignment(tripId: string, assignmentId: string) {
    return withTransaction(async (tx) => {
      const trip = await tx.query<{actualDepartureAt:Date|null}>(`SELECT actual_departure_at AS "actualDepartureAt" FROM carrier_trips WHERE id=$1 FOR UPDATE`,[tripId]);
      if (!trip.rows[0] || trip.rows[0].actualDepartureAt)
        throw new TransportError(
          "TRIP_DEPARTED",
          "Assignments can only be removed before departure",
        );
      const assignment = await tx.query(`SELECT id FROM carrier_trip_case_assignments WHERE id=$1 AND trip_id=$2 AND removed_at IS NULL FOR UPDATE`,[assignmentId,tripId]);
      if (!assignment.rowCount) throw new TransportError("NOT_FOUND", "Active assignment not found", 404);
      const at = new Date();
      await tx.query(`UPDATE carrier_trip_case_assignments SET removed_at=$2 WHERE id=$1`,[assignmentId,at]);
      await tx.query(`UPDATE transport_legs SET ended_at=$2 WHERE carrier_trip_assignment_id=$1 AND ended_at IS NULL`,[assignmentId,at]);
      return { id: assignmentId, removedAt: at };
    });
  },
  async updateTrip(
    id: string,
    data: {
      destination?: string;
      plannedDepartureAt?: Date;
      estimatedArrivalAt?: Date;
      shipmentCaseIds?: string[];
      notes?: string | null;
    },
    actorId: string,
  ) {
    return withTransaction(async (tx) => {
      const tripResult=await tx.query<{id:string;actualDepartureAt:Date|null;destination:string;capacity:number}>(`SELECT t.id,t.actual_departure_at AS "actualDepartureAt",t.destination,c.capacity FROM carrier_trips t JOIN carriers c ON c.id=t.carrier_id WHERE t.id=$1 FOR UPDATE OF t,c`,[id]);
      const trip=tripResult.rows[0];
      if (!trip) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (
        trip.actualDepartureAt &&
        ((data.destination && data.destination !== trip.destination) ||
          data.shipmentCaseIds?.length)
      )
        throw new TransportError(
          "TRIP_DEPARTED",
          "Destination and manifest cannot change after departure",
        );
      const { shipmentCaseIds, ...tripData } = data;
      const columns={destination:"destination",plannedDepartureAt:"planned_departure_at",estimatedArrivalAt:"estimated_arrival_at",notes:"notes"} as const;const values:unknown[]=[];const sets:string[]=[];
      for(const key of Object.keys(columns) as (keyof typeof columns)[])if(tripData[key]!==undefined){values.push(tripData[key]);sets.push(`${columns[key]}=$${values.length}`)}
      values.push(id);const updated=await tx.query(`UPDATE carrier_trips SET ${sets.length?`${sets.join(",")},`:""}updated_at=now() WHERE id=$${values.length} RETURNING *`,values);
      if (shipmentCaseIds?.length) {
        const ids = [...new Set(shipmentCaseIds)].sort();
        const locked = await tx.query(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[ids]);
        if (locked.rowCount !== ids.length)
          throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
        const cases = await tx.query<{id:string}>(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) AND lifecycle='OPEN' AND status IN ('READY_FOR_LOADING_AT_LENGEH','WAITING_FOR_CARRIER')`,[ids]);
        if (cases.rowCount !== ids.length)
          throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
        if ((await tx.query(`SELECT 1 FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) AND ended_at IS NULL LIMIT 1`,[ids])).rowCount)
          throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
        const existing = await tx.query<{count:number}>(`SELECT count(*)::int AS count FROM carrier_trip_case_assignments WHERE trip_id=$1 AND removed_at IS NULL`,[id]);
        if ((existing.rows[0].count + cases.rowCount) > trip.capacity)
          throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
        await createRoadAssignmentsInTransaction(tx, id, cases.rows, actorId);
      }
      return camelize(updated.rows[0]);
    });
  },
  async createTrip(data: TripInput, actorId: string) {
    return withTransaction(async (tx) => {
      const rows = await tx.query<{ id: string; isActive: boolean; capacity: number }>(`SELECT id,is_active AS "isActive",capacity FROM carriers WHERE id=$1 FOR UPDATE`,[data.carrierId]);
      const carrier = rows.rows[0];
      if (!carrier) throw new TransportError("NOT_FOUND", "Carrier not found", 404);
      if (!carrier.isActive)
        throw new TransportError("CARRIER_INACTIVE", "Select an active carrier");
      const ids = [...data.shipmentCaseIds].sort();
      const locked = await tx.query(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[ids]);
      if (locked.rowCount !== ids.length)
        throw new TransportError(
          "INELIGIBLE_CASE",
          "All cases must be open and waiting for a carrier",
        );
      const cases = await tx.query<{id:string}>(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) AND lifecycle='OPEN' AND status IN ('READY_FOR_LOADING_AT_LENGEH','WAITING_FOR_CARRIER')`,[ids]);
      if (cases.rowCount !== ids.length)
        throw new TransportError(
          "INELIGIBLE_CASE",
          "All cases must be open and waiting for a carrier",
        );
      if ((cases.rowCount??0) > carrier.capacity)
        throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
      const active = await tx.query(`SELECT 1 FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) AND ended_at IS NULL LIMIT 1`,[ids]);
      if (active.rowCount)
        throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
      const trip = (await tx.query(`INSERT INTO carrier_trips (id,identifier,carrier_id,destination,planned_departure_at,estimated_arrival_at,notes,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,now()) RETURNING *`,[newId(),await nextTransportIdentifier(tx,"carrierTrip"),data.carrierId,data.destination,data.plannedDepartureAt,data.estimatedArrivalAt,data.notes??null])).rows[0];
      await createRoadAssignmentsInTransaction(tx, trip.id, cases.rows, actorId);
      return camelize(trip);
    });
  },
  async listTrips(q: string, page: number, pageSize: number) {
    const values=q? [contains(q)]:[];const where=q?`WHERE t.identifier ILIKE $1 OR t.destination ILIKE $1 OR c.identifier ILIKE $1 OR c.registration_plate ILIKE $1`:``;
    const {items,total}=await pageQuery<{item:TripListRow}>(`SELECT to_jsonb(t)||jsonb_build_object('carrier',to_jsonb(c),'assignments',COALESCE((SELECT jsonb_agg(jsonb_build_object('shipmentCase',jsonb_build_object('id',a.shipment_case_id))) FROM carrier_trip_case_assignments a WHERE a.trip_id=t.id AND a.removed_at IS NULL),'[]'::jsonb),'vehicleCount',(SELECT count(*)::int FROM carrier_trip_case_assignments a WHERE a.trip_id=t.id AND a.removed_at IS NULL)) AS item`,`FROM carrier_trips t JOIN carriers c ON c.id=t.carrier_id ${where}`,`t.created_at DESC`,values,page,pageSize);
    return list(items.map(item=>camelize(item.item)),total,page,pageSize);
  },
  getTrip(id: string): Promise<TripDetail | null> {
    return query<{result:Record<string,unknown>}>(`SELECT to_jsonb(t)||jsonb_build_object('carrier',to_jsonb(c),'assignments',COALESCE((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('shipmentCase',to_jsonb(s)||jsonb_build_object('vehicle',to_jsonb(v)||jsonb_build_object('vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1))) ORDER BY a.assigned_at) FROM carrier_trip_case_assignments a JOIN shipment_cases s ON s.id=a.shipment_case_id JOIN vehicles v ON v.id=s.vehicle_id WHERE a.trip_id=t.id),'[]'::jsonb)) AS result FROM carrier_trips t JOIN carriers c ON c.id=t.carrier_id WHERE t.id=$1`,[id]).then(r=>r.rows[0]?camelize(r.rows[0].result) as unknown as TripDetail:null);
  },
  async assignTrip(id: string, caseIds: string[], actorId: string) {
    return withTransaction(async (tx) => {
      const result=await tx.query<{id:string;actualDepartureAt:Date|null;isActive:boolean;capacity:number}>(`SELECT t.id,t.actual_departure_at AS "actualDepartureAt",c.is_active AS "isActive",c.capacity FROM carrier_trips t JOIN carriers c ON c.id=t.carrier_id WHERE t.id=$1 FOR UPDATE OF t,c`,[id]);
      const trip=result.rows[0];
      if (!trip) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (trip.actualDepartureAt)
        throw new TransportError("TRIP_DEPARTED", "Cannot assign to a departed trip");
      if (!trip.isActive)
        throw new TransportError("CARRIER_INACTIVE", "Carrier is inactive");
      const ids = [...new Set(caseIds)].sort();
      const locked = await tx.query(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) ORDER BY id FOR UPDATE`,[ids]);
      if (locked.rowCount !== ids.length)
        throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
      const cases = await tx.query<{id:string}>(`SELECT id FROM shipment_cases WHERE id=ANY($1::text[]) AND lifecycle='OPEN' AND status IN ('READY_FOR_LOADING_AT_LENGEH','WAITING_FOR_CARRIER')`,[ids]);
      if (cases.rowCount !== ids.length)
        throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
      const active = await tx.query(`SELECT 1 FROM transport_legs WHERE shipment_case_id=ANY($1::text[]) AND ended_at IS NULL LIMIT 1`,[ids]);
      if (active.rowCount)
        throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
      const existing = await tx.query<{count:number}>(`SELECT count(*)::int AS count FROM carrier_trip_case_assignments WHERE trip_id=$1 AND removed_at IS NULL`,[id]);
      const vehicleCount = existing.rows[0].count + (cases.rowCount??0);
      if (vehicleCount > trip.capacity)
        throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
      return createRoadAssignmentsInTransaction(tx, id, cases.rows, actorId);
    });
  },
  async updateTripDeparture(id: string, at: Date, actorId: string) {
    return withTransaction(async (tx) => {
      const current = await tx.query<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }>(`SELECT actual_departure_at AS "actualDepartureAt",actual_arrival_at AS "actualArrivalAt" FROM carrier_trips WHERE id=$1 FOR UPDATE`,[id]);
      if (!current.rows[0]) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (current.rows[0].actualDepartureAt || current.rows[0].actualArrivalAt)
        throw new TransportError("ALREADY_DEPARTED", "Trip departure is already recorded");
      const assignments = await tx.query<{ shipmentCaseId: string }>(`SELECT shipment_case_id AS "shipmentCaseId" FROM carrier_trip_case_assignments WHERE trip_id=$1 AND removed_at IS NULL`,[id]);
      if (!assignments.rowCount)
        throw new TransportError("EMPTY_MANIFEST", "Cannot depart with an empty manifest");
      const trip = await tx.query(`UPDATE carrier_trips SET actual_departure_at=$2,updated_at=now() WHERE id=$1 RETURNING *`,[id,at]);
      await transitionBatchInTransaction(
        tx,
        assignments.rows.map((a) => a.shipmentCaseId),
        "IN_TRANSIT_TO_DESTINATION",
        actorId,
        "Carrier trip departure",
      );
      return trip.rows[0];
    });
  },
  async confirmTripArrival(id: string, at: Date, parkingLocation: string | null, actorId: string) {
    return withTransaction(async (tx) => {
      const current = await tx.query<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }>(`SELECT actual_departure_at AS "actualDepartureAt",actual_arrival_at AS "actualArrivalAt" FROM carrier_trips WHERE id=$1 FOR UPDATE`,[id]);
      if (!current.rows[0]) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (!current.rows[0].actualDepartureAt || current.rows[0].actualArrivalAt)
        throw new TransportError(
          "INVALID_ARRIVAL",
          "Record departure first; arrival can only be confirmed once",
        );
      if (at < current.rows[0].actualDepartureAt)
        throw new TransportError("INVALID_ARRIVAL", "Arrival cannot precede departure");
      const assignments = await tx.query<{ id: string; shipmentCaseId: string }>(`SELECT id,shipment_case_id AS "shipmentCaseId" FROM carrier_trip_case_assignments WHERE trip_id=$1 AND removed_at IS NULL`,[id]);
      if (!assignments.rowCount)
        throw new TransportError(
          "INVALID_TRANSITION",
          "Every assigned case must be in transit before arrival",
        );
      const trip = await tx.query(`UPDATE carrier_trips SET actual_arrival_at=$2,parking_location=$3,updated_at=now() WHERE id=$1 RETURNING *`,[id,at,parkingLocation]);
      await transitionBatchInTransaction(
        tx,
        assignments.rows.map((a) => a.shipmentCaseId),
        "ARRIVED_BEHIND_FENCE",
        actorId,
        "Confirmed behind-fence arrival",
      );
      if (parkingLocation)
        for(const assignment of assignments.rows) await tx.query(`INSERT INTO shipment_parking_history (id,shipment_case_id,new_value,actor_id,reason) VALUES ($1,$2,$3,$4,$5)`,[newId(),assignment.shipmentCaseId,parkingLocation,actorId,"Recorded at behind-fence arrival"]);
      await tx.query(`UPDATE transport_legs SET ended_at=now() WHERE carrier_trip_assignment_id=ANY($1::text[]) AND ended_at IS NULL`,[assignments.rows.map(a=>a.id)]);
      return trip.rows[0];
    });
  },
};
