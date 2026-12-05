import { newId, query, withTransaction } from "@/lib/db";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { VehicleInput } from "./validation";
import type { VehicleListItemDTO } from "./dto";
import { tehranDateBounds } from "@/lib/date-only";

const vehicleColumns = `id,identifier,vin,manufacturer,model,model_year AS "modelYear",exterior_color AS "exteriorColor",notes,created_at AS "createdAt",updated_at AS "updatedAt"`;
type VehicleRow = { id:string; identifier:string; vin:string; manufacturer:string|null; model:string|null; modelYear:number|null; exteriorColor:string|null; notes:string|null; createdAt:Date; updatedAt:Date };
type CaseRow = { id:string; identifier:string; vehicleId:string; vehicleAssignedAt:Date; vehicleAssignedById:string|null; splitFromCaseId:string|null; lifecycle:"OPEN"|"CLOSED"; status:string; estimatedArrivalAt:Date|string|null; portEntryAt:Date|string|null; destination:string|null; clearanceResponsibility:"CUSTOMER"|"COMPANY"|null; closedAt:Date|null; closedById:string|null; closureReason:string|null; notes:string|null; createdAt:Date; updatedAt:Date };
type OwnershipRow = { id:string; vehicleId:string; ownerId:string; previousOwnerId:string|null; effectiveAt:Date|string; registeredById:string; notes:string|null; createdAt:Date; owner:{displayName:string}; previousOwner:{displayName:string}|null; registeredBy:{fullName:string} };
type RelatedCustomer = {id:string;identifier:string;type:"INDIVIDUAL"|"COMPANY";displayName:string;phone:string|null;trackingToken:string;alternatePhone:string|null;nationalId:string|null;registrationNumber:string|null;contactPerson:string|null;notes:string|null;createdAt:Date;updatedAt:Date};
type VehicleRelationshipRow = { id:string; vehicleId:string; customerId:string; startedAt:Date; endedAt:Date|null; changeReason:string|null; createdById:string; createdAt:Date; customer:RelatedCustomer; createdBy:{fullName:string} };
type LegRow = {shipmentCaseId:string;id:string;endedAt:Date|null;seaAssignment:{voyage:{identifier:string}}|null;roadAssignment:{trip:{destination:string}}|null};
type ClearanceRow = {shipmentCaseId:string;id:string;identifier:string;completedAt:Date|null;steps:Array<{completedAt:Date|null;isRequired:boolean}>};
type VesselAssignmentRow = { shipmentCaseId:string;id:string;vesselShipmentId:string;assignedById:string;assignedAt:Date;arrivedAt:Date|null;vesselShipment:{id:string;identifier:string;vesselName:string;partNumber:string|null} };
type HandoverRow = { shipmentCaseId:string;id:string;recipientName:string;handedOverAt:Date;notes:string|null;createdById:string;createdAt:Date };
type ParkingRow = { shipmentCaseId:string;id:string;previousValue:string|null;newValue:string;reason:string|null;actorId:string;occurredAt:Date };
type StatusRow = { shipmentCaseId:string;id:string;fromStatus:string|null;toStatus:string;actorId:string;reason:string|null;occurredAt:Date };
const asDate = (value: string | Date | null) => value == null ? null : value instanceof Date ? value : new Date(`${value.slice(0,10)}T00:00:00.000Z`);

export const vehicleRepository = {
  async create(data: VehicleInput) {
    const { chassisSuffix, ...fields } = data;
    return withTransaction(async client => {
      const result = await client.query(`INSERT INTO vehicles (id,identifier,vin,manufacturer,model,model_year,exterior_color,notes,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING ${vehicleColumns}`,
        [newId(), await nextTransportIdentifier(client,"vehicle"), chassisSuffix, fields.manufacturer ?? null, fields.model ?? null, fields.modelYear ?? null, fields.exteriorColor ?? null, fields.notes ?? null]);
      return result.rows[0];
    });
  },
  async update(id: string, data: { manufacturer?: string | null; model?: string | null; modelYear?: number | null; exteriorColor?: string | null; notes?: string | null }) {
    const map = { manufacturer:"manufacturer", model:"model", modelYear:"model_year", exteriorColor:"exterior_color", notes:"notes" } as const;
    const values: unknown[] = [id]; const sets: string[] = [];
    for (const key of Object.keys(map) as (keyof typeof map)[]) if (data[key] !== undefined) { values.push(data[key]); sets.push(`${map[key]}=$${values.length}`); }
    if (!sets.length) { const existing=await query(`SELECT ${vehicleColumns} FROM vehicles WHERE id=$1`,[id]); return existing.rows[0] ?? null; }
    sets.push("updated_at=now()");
    const result = await query(`UPDATE vehicles SET ${sets.join(",")} WHERE id=$1 RETURNING ${vehicleColumns}`,values);
    return result.rows[0] ?? null;
  },
  async findById(id: string) {
    const vehicleResult = await query<VehicleRow>(`SELECT ${vehicleColumns} FROM vehicles WHERE id=$1`,[id]);
    const vehicle = vehicleResult.rows[0]; if (!vehicle) return null;
    const [ownership, relationships, cases, costs] = await Promise.all([
      query<OwnershipRow>(`SELECT h.id,h.vehicle_id AS "vehicleId",h.owner_id AS "ownerId",h.previous_owner_id AS "previousOwnerId",h.effective_at AS "effectiveAt",h.registered_by_id AS "registeredById",h.notes,h.created_at AS "createdAt",
        jsonb_build_object('displayName',o.display_name) AS owner,
        CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object('displayName',p.display_name) END AS "previousOwner",
        jsonb_build_object('fullName',e.full_name) AS "registeredBy"
        FROM vehicle_ownership_history h JOIN customers o ON o.id=h.owner_id LEFT JOIN customers p ON p.id=h.previous_owner_id JOIN employees e ON e.id=h.registered_by_id
        WHERE h.vehicle_id=$1 ORDER BY h.effective_at DESC,h.created_at DESC`,[id]),
      query<VehicleRelationshipRow>(`SELECT r.id,r.vehicle_id AS "vehicleId",r.customer_id AS "customerId",r.started_at AS "startedAt",r.ended_at AS "endedAt",r.change_reason AS "changeReason",r.created_by_id AS "createdById",r.created_at AS "createdAt",
        to_jsonb(c) || jsonb_build_object('displayName',c.display_name,'trackingToken',c.tracking_token,'alternatePhone',c.alternate_phone,'nationalId',c.national_id,'registrationNumber',c.registration_number,'contactPerson',c.contact_person,'createdAt',c.created_at,'updatedAt',c.updated_at) AS customer,
        jsonb_build_object('fullName',e.full_name) AS "createdBy"
        FROM vehicle_customer_relationships r JOIN customers c ON c.id=r.customer_id JOIN employees e ON e.id=r.created_by_id WHERE r.vehicle_id=$1 ORDER BY r.started_at DESC`,[id]),
      query<CaseRow>(`SELECT id,identifier,vehicle_id AS "vehicleId",vehicle_assigned_at AS "vehicleAssignedAt",vehicle_assigned_by_id AS "vehicleAssignedById",split_from_case_id AS "splitFromCaseId",lifecycle,status,estimated_arrival_at AS "estimatedArrivalAt",port_entry_at AS "portEntryAt",destination,clearance_responsibility AS "clearanceResponsibility",closed_at AS "closedAt",closed_by_id AS "closedById",closure_reason AS "closureReason",notes,created_at AS "createdAt",updated_at AS "updatedAt" FROM shipment_cases WHERE vehicle_id=$1 ORDER BY created_at DESC`,[id]),
      query(`SELECT c.id,c.identifier,c.vehicle_id AS "vehicleId",c.category_id AS "categoryId",c.description,c.amount::text AS amount,c.currency,c.incurred_at AS "incurredAt",c.notes,c.creation_idempotency_key AS "creationIdempotencyKey",c.creation_payload_hash AS "creationPayloadHash",c.created_by_id AS "createdById",c.created_at AS "createdAt",c.updated_at AS "updatedAt",jsonb_build_object('id',cat.id,'name',cat.name,'isActive',cat.is_active,'sortOrder',cat.sort_order,'createdAt',cat.created_at,'updatedAt',cat.updated_at) AS category FROM vehicle_costs c JOIN cost_categories cat ON cat.id=c.category_id WHERE c.vehicle_id=$1 ORDER BY c.created_at ASC`,[id]),
    ]);
    const caseIds = cases.rows.map(row=>row.id);
    let children: { vessels:VesselAssignmentRow[];handovers:HandoverRow[];parking:ParkingRow[];clearance:ClearanceRow[];statuses:StatusRow[];legs:LegRow[] } = { vessels:[],handovers:[],parking:[],clearance:[],statuses:[],legs:[] };
    if (caseIds.length) {
      const [vessels,handovers,parking,clearance,statuses,legs] = await Promise.all([
        query<VesselAssignmentRow>(`SELECT a.id,a.shipment_case_id AS "shipmentCaseId",a.vessel_shipment_id AS "vesselShipmentId",a.assigned_by_id AS "assignedById",a.assigned_at AS "assignedAt",a.arrived_at AS "arrivedAt",jsonb_build_object('id',s.id,'identifier',s.identifier,'vesselName',s.vessel_name,'partNumber',s.part_number::text) AS "vesselShipment" FROM vessel_shipment_case_assignments a JOIN vessel_shipments s ON s.id=a.vessel_shipment_id WHERE a.shipment_case_id=ANY($1::text[]) ORDER BY a.assigned_at DESC,a.id DESC`,[caseIds]),
        query<HandoverRow>(`SELECT id,shipment_case_id AS "shipmentCaseId",recipient_name AS "recipientName",handed_over_at AS "handedOverAt",notes,created_by_id AS "createdById",created_at AS "createdAt" FROM document_handovers WHERE shipment_case_id=ANY($1::text[])`,[caseIds]),
        query<ParkingRow>(`SELECT DISTINCT ON (shipment_case_id) id,shipment_case_id AS "shipmentCaseId",previous_value AS "previousValue",new_value AS "newValue",reason,actor_id AS "actorId",occurred_at AS "occurredAt" FROM shipment_parking_history WHERE shipment_case_id=ANY($1::text[]) ORDER BY shipment_case_id,occurred_at DESC`,[caseIds]),
        query<ClearanceRow>(`SELECT p.id,p.identifier,p.shipment_case_id AS "shipmentCaseId",p.assigned_employee_id AS "assignedEmployeeId",p.started_at AS "startedAt",p.completed_at AS "completedAt",p.notes,COALESCE(jsonb_agg(jsonb_build_object('id',s.id,'stepDefinitionId',s.step_definition_id,'name',s.name,'description',s.description,'sortOrder',s.sort_order,'isRequired',s.is_required,'startedAt',s.started_at,'completedAt',s.completed_at,'completedById',s.completed_by_id,'notes',s.notes)) FILTER(WHERE s.id IS NOT NULL),'[]'::jsonb) AS steps FROM clearance_processes p LEFT JOIN clearance_step_progress s ON s.clearance_process_id=p.id WHERE p.shipment_case_id=ANY($1::text[]) GROUP BY p.id`,[caseIds]),
        query<StatusRow>(`SELECT DISTINCT ON (shipment_case_id) id,shipment_case_id AS "shipmentCaseId",from_status AS "fromStatus",to_status AS "toStatus",actor_id AS "actorId",reason,occurred_at AS "occurredAt" FROM shipment_status_history WHERE shipment_case_id=ANY($1::text[]) ORDER BY shipment_case_id,occurred_at DESC`,[caseIds]),
        query<LegRow>(`SELECT l.id,l.shipment_case_id AS "shipmentCaseId",l.mode,l.sequence,l.sea_voyage_assignment_id AS "seaVoyageAssignmentId",l.carrier_trip_assignment_id AS "carrierTripAssignmentId",l.started_at AS "startedAt",l.ended_at AS "endedAt",
          CASE WHEN sa.id IS NULL THEN NULL ELSE jsonb_build_object('id',sa.id,'voyage',jsonb_build_object('id',sv.id,'identifier',sv.identifier,'vesselName',sv.vessel_name,'originPort',sv.origin_port,'destinationPort',sv.destination_port,'estimatedDepartureAt',sv.estimated_departure_at,'actualDepartureAt',sv.actual_departure_at,'estimatedArrivalAt',sv.estimated_arrival_at,'actualArrivalAt',sv.actual_arrival_at,'notes',sv.notes,'createdAt',sv.created_at,'updatedAt',sv.updated_at)) END AS "seaAssignment",
          CASE WHEN ra.id IS NULL THEN NULL ELSE jsonb_build_object('id',ra.id,'trip',jsonb_build_object('id',t.id,'identifier',t.identifier,'carrierId',t.carrier_id,'origin',t.origin,'destination',t.destination,'plannedDepartureAt',t.planned_departure_at,'actualDepartureAt',t.actual_departure_at,'estimatedArrivalAt',t.estimated_arrival_at,'actualArrivalAt',t.actual_arrival_at,'parkingLocation',t.parking_location,'notes',t.notes,'carrier',jsonb_build_object('id',c.id,'identifier',c.identifier,'registrationPlate',c.registration_plate,'driverName',c.driver_name,'driverPhone',c.driver_phone,'capacity',c.capacity,'isActive',c.is_active,'notes',c.notes,'createdAt',c.created_at,'updatedAt',c.updated_at))) END AS "roadAssignment"
          FROM transport_legs l LEFT JOIN sea_voyage_case_assignments sa ON sa.id=l.sea_voyage_assignment_id LEFT JOIN sea_voyages sv ON sv.id=sa.voyage_id
          LEFT JOIN carrier_trip_case_assignments ra ON ra.id=l.carrier_trip_assignment_id LEFT JOIN carrier_trips t ON t.id=ra.trip_id LEFT JOIN carriers c ON c.id=t.carrier_id
          WHERE l.shipment_case_id=ANY($1::text[]) AND l.ended_at IS NULL ORDER BY l.sequence`,[caseIds]),
      ]);
      children={vessels:vessels.rows,handovers:handovers.rows,parking:parking.rows,clearance:clearance.rows,statuses:statuses.rows,legs:legs.rows};
    }
    const byCase=<T extends {shipmentCaseId:string}>(rows:T[],caseId:string)=>rows.filter(row=>row.shipmentCaseId===caseId);
    const shipmentCases=cases.rows.map((row:CaseRow)=>({ ...row,
      estimatedArrivalAt:asDate(row.estimatedArrivalAt),portEntryAt:asDate(row.portEntryAt),
      vesselAssignments:byCase(children.vessels,row.id),handovers:byCase(children.handovers,row.id).map(h=>({...h,handedOverAt:asDate(h.handedOverAt)})),
      parkingHistory:byCase(children.parking,row.id),clearanceProcess:byCase(children.clearance,row.id)[0]??null,
      statusHistory:byCase(children.statuses,row.id),transportLegs:byCase(children.legs,row.id),
    }));
    return {...vehicle,ownershipHistory:ownership.rows.map(row=>({...row,effectiveAt:asDate(row.effectiveAt)!})),customerRelationships:relationships.rows,shipmentCases,costs:costs.rows.map(row=>({...row,incurredAt:asDate(row.incurredAt)}))};
  },
  async search(queryText:string,page:number,pageSize:number,from?:string,to?:string,filters:{vesselName?:string;partNumber?:string}={}) {
    const bounds=tehranDateBounds(from,to);const values:unknown[]=[];const clauses:string[]=[];
    if(queryText){values.push(`%${queryText.replace(/[\\%_]/g,"\\$&")}%`);clauses.push(`(v.vin ILIKE $${values.length} ESCAPE E'\\\\' OR v.manufacturer ILIKE $${values.length} ESCAPE E'\\\\' OR v.model ILIKE $${values.length} ESCAPE E'\\\\' OR vs.vessel_name ILIKE $${values.length} ESCAPE E'\\\\' OR vs.part_number::text ILIKE $${values.length} ESCAPE E'\\\\')`);}
    if(filters.vesselName){values.push(filters.vesselName);clauses.push(`vs.vessel_name=$${values.length}`);}if(filters.partNumber){values.push(filters.partNumber);clauses.push(`vs.part_number=$${values.length}::bigint`);}
    if(bounds.from){values.push(bounds.from);clauses.push(`v.created_at >= $${values.length}`);}if(bounds.toExclusive){values.push(bounds.toExclusive);clauses.push(`v.created_at < $${values.length}`);}
    const joins=`FROM vehicles v LEFT JOIN LATERAL (SELECT sc.id FROM shipment_cases sc WHERE sc.vehicle_id=v.id ORDER BY CASE WHEN sc.lifecycle='OPEN' THEN 0 ELSE 1 END,sc.created_at DESC,sc.id DESC LIMIT 1) chosen ON true LEFT JOIN LATERAL (SELECT a.vessel_shipment_id FROM vessel_shipment_case_assignments a WHERE a.shipment_case_id=chosen.id ORDER BY a.assigned_at DESC,a.id DESC LIMIT 1) latest ON true LEFT JOIN vessel_shipments vs ON vs.id=latest.vessel_shipment_id`;
    const where=clauses.length?`WHERE ${clauses.join(" AND ")}`:"";const count=await query<{total:string}>(`SELECT count(DISTINCT v.id)::text AS total ${joins} ${where}`,values);const total=Number(count.rows[0].total);
    values.push(pageSize,(page-1)*pageSize);const items=await query<VehicleListItemDTO>(`SELECT v.id,v.vin,v.manufacturer,v.model,v.model_year AS "modelYear",v.exterior_color AS "exteriorColor",v.notes,vs.vessel_name AS "vesselName",vs.part_number::text AS "partNumber" ${joins} ${where} ORDER BY v.created_at DESC LIMIT $${values.length-1} OFFSET $${values.length}`,values);
    return {items:items.rows,total,page,pageSize,totalPages:Math.ceil(total/pageSize)};
  },
};

