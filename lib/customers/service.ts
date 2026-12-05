import { newId, query, withTransaction } from "@/lib/db";
import type { PoolClient } from "pg";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { CustomerInput } from "./validation";
import { tehranDateBounds } from "@/lib/date-only";
import { randomBytes } from "node:crypto";

export class CustomerError extends Error {
  constructor(public code: string, message: string, public status = 409) {
    super(message);
    this.name = "CustomerError";
  }
}

type CustomerRow = {
  id: string; identifier: string; type: "INDIVIDUAL" | "COMPANY"; displayName: string; phone: string | null;
  trackingToken: string; alternatePhone: string | null; nationalId: string | null; registrationNumber: string | null;
  contactPerson: string | null; notes: string | null; createdAt: Date; updatedAt: Date;
};
type CustomerVehicle = { id: string; identifier: string; vin: string; manufacturer: string | null; model: string | null; shipmentCases: Array<{ id: string; identifier: string; lifecycle: string; status: string; vesselName:string|null;partNumber:string|null; clearanceProcess: { id: string; identifier: string; completedAt: Date | null } | null }> };
type RelationshipHistoryRow = { id: string; vehicleId: string; customerId: string; startedAt: Date; endedAt: Date | null; changeReason: string | null; createdAt: Date; customer: CustomerRow; createdBy: { id: string; fullName: string } };
const customerColumns = `id, identifier, type, display_name AS "displayName", phone,
  tracking_token AS "trackingToken", alternate_phone AS "alternatePhone", national_id AS "nationalId",
  registration_number AS "registrationNumber", contact_person AS "contactPerson", notes,
  created_at AS "createdAt", updated_at AS "updatedAt"`;
const customerValues = (data: CustomerInput) => [data.type, data.displayName,
  data.phone ?? null, data.alternatePhone ?? null, data.nationalId ?? null,
  data.type === "COMPANY" ? data.registrationNumber ?? null : null,
  data.type === "COMPANY" ? data.contactPerson ?? null : null, data.notes ?? null];

async function insertCustomer(client: PoolClient, data: CustomerInput): Promise<CustomerRow> {
  const duplicate = await client.query(`SELECT id FROM customers WHERE ($1::text IS NOT NULL AND phone = $1)
    OR ($2::text IS NOT NULL AND type = $3 AND national_id = $2) LIMIT 1`,
    [data.phone ?? null, data.nationalId ?? null, data.type]);
  if (duplicate.rowCount) throw new CustomerError("DUPLICATE_CUSTOMER", "Customer identity already exists", 409);
  const values = customerValues(data);
  const result = await client.query<CustomerRow>(`INSERT INTO customers
    (id, identifier, type, display_name, phone, tracking_token, alternate_phone, national_id, registration_number, contact_person, notes, updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()) RETURNING ${customerColumns}`,
    [newId(), await nextTransportIdentifier(client, "customer"), values[0], values[1], values[2], randomBytes(32).toString("base64url"), ...values.slice(3)]);
  return result.rows[0];
}

export const customerService = {
  createWithin(client: PoolClient, data: CustomerInput) { return insertCustomer(client, data); },
  async create(data: CustomerInput) {
    try { return await withTransaction(client => insertCustomer(client, data)); }
    catch (error) { if (isUniqueViolation(error)) throw new CustomerError("DUPLICATE_CUSTOMER", "Customer identity already exists", 409); throw error; }
  },
  async update(id: string, data: CustomerInput) {
    const values = customerValues(data);
    const duplicate = await query(`SELECT id FROM customers WHERE id <> $1 AND
      (($2::text IS NOT NULL AND phone = $2) OR ($3::text IS NOT NULL AND type = $4 AND national_id = $3)) LIMIT 1`,
      [id, values[2], values[5], values[0]]);
    if (duplicate.rowCount) throw new CustomerError("DUPLICATE_CUSTOMER", "Customer identity already exists", 409);
    try {
      const result = await query<CustomerRow>(`UPDATE customers SET type=$2,display_name=$3,phone=$4,alternate_phone=$5,
        national_id=$6,registration_number=$7,contact_person=$8,notes=$9,updated_at=now() WHERE id=$1 RETURNING ${customerColumns}`,
        [id, ...values]);
      if (!result.rowCount) throw new CustomerError("NOT_FOUND", "Customer not found", 404);
      return result.rows[0];
    } catch (error) { if (isUniqueViolation(error)) throw new CustomerError("DUPLICATE_CUSTOMER", "Customer identity already exists", 409); throw error; }
  },
  async get(id: string) {
    const result = await query<CustomerRow>(`SELECT ${customerColumns} FROM customers WHERE id=$1`, [id]);
    const customer = result.rows[0]; if (!customer) return null;
    const relations = await query<{ id:string; startedAt:Date; endedAt:Date|null; changeReason:string|null; vehicle:Omit<CustomerVehicle,"shipmentCases">; createdBy:{id:string;fullName:string}; shipmentCases:CustomerVehicle["shipmentCases"] }>(`SELECT r.id,r.started_at AS "startedAt",r.ended_at AS "endedAt",r.change_reason AS "changeReason",
      jsonb_build_object('id',v.id,'identifier',v.identifier,'vin',v.vin,'manufacturer',v.manufacturer,'model',v.model,'modelYear',v.model_year) AS vehicle,
      jsonb_build_object('id',e.id,'fullName',e.full_name) AS "createdBy",
      CASE WHEN sc.id IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('id',sc.id,'identifier',sc.identifier,'lifecycle',sc.lifecycle,'status',sc.status,
        'vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=sc.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),
        'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=sc.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),
        'clearanceProcess',CASE WHEN cp.id IS NULL THEN NULL ELSE jsonb_build_object('id',cp.id,'identifier',cp.identifier,'completedAt',cp.completed_at) END)) END AS "shipmentCases"
      FROM vehicle_customer_relationships r JOIN vehicles v ON v.id=r.vehicle_id JOIN employees e ON e.id=r.created_by_id
      LEFT JOIN LATERAL (SELECT scx.* FROM shipment_cases scx WHERE scx.vehicle_id=v.id ORDER BY CASE WHEN scx.lifecycle='OPEN' THEN 0 ELSE 1 END,scx.created_at DESC,scx.id DESC LIMIT 1) sc ON true
      LEFT JOIN clearance_processes cp ON cp.shipment_case_id=sc.id
      WHERE r.customer_id=$1 ORDER BY r.started_at DESC`, [id]);
    return { ...customer, relationships: relations.rows.map(row => ({ ...row,
      vehicle: { ...row.vehicle, shipmentCases: row.shipmentCases },
    })) };
  },
  async search(q: string, page: number, pageSize: number, from?: string, to?: string) {
    const bounds = tehranDateBounds(from, to);
    const clauses: string[] = []; const values: unknown[] = [];
    if (q) { values.push(`%${escapeLike(q)}%`); clauses.push(`(identifier ILIKE $${values.length} ESCAPE E'\\\\' OR display_name ILIKE $${values.length} ESCAPE E'\\\\' OR phone LIKE $${values.length} ESCAPE E'\\\\' OR national_id LIKE $${values.length} ESCAPE E'\\\\')`); }
    if (bounds.from) { values.push(bounds.from); clauses.push(`created_at >= $${values.length}`); }
    if (bounds.toExclusive) { values.push(bounds.toExclusive); clauses.push(`created_at < $${values.length}`); }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const count = await query<{ total: string }>(`SELECT count(*)::text AS total FROM customers ${where}`, values);
    values.push(pageSize, (page - 1) * pageSize);
    const items = await query<CustomerRow>(`SELECT ${customerColumns} FROM customers ${where} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`, values);
    const total = Number(count.rows[0].total);
    return { items: items.rows, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  },
  async assign(vehicleId: string, customerId: string, actorId: string, changeReason?: string | null) {
    return withTransaction(async client => {
      const vehicle = await client.query(`SELECT id FROM vehicles WHERE id=$1 FOR UPDATE`, [vehicleId]);
      if (!vehicle.rowCount) throw new CustomerError("VEHICLE_NOT_FOUND", "Vehicle not found", 404);
      const customer = await client.query(`SELECT id FROM customers WHERE id=$1`, [customerId]);
      if (!customer.rowCount) throw new CustomerError("CUSTOMER_NOT_FOUND", "Customer not found", 404);
      const current = await client.query(`SELECT id,vehicle_id AS "vehicleId",customer_id AS "customerId",started_at AS "startedAt",ended_at AS "endedAt",change_reason AS "changeReason",created_by_id AS "createdById",created_at AS "createdAt" FROM vehicle_customer_relationships WHERE vehicle_id=$1 AND ended_at IS NULL FOR UPDATE`, [vehicleId]);
      if (current.rows[0]?.customerId === customerId) return current.rows[0];
      if (current.rows[0]) await client.query(`UPDATE vehicle_customer_relationships SET ended_at=now() WHERE id=$1`, [current.rows[0].id]);
      const inserted = await client.query(`INSERT INTO vehicle_customer_relationships (id,vehicle_id,customer_id,created_by_id,change_reason) VALUES ($1,$2,$3,$4,$5)
        RETURNING id,vehicle_id AS "vehicleId",customer_id AS "customerId",started_at AS "startedAt",ended_at AS "endedAt",change_reason AS "changeReason",created_by_id AS "createdById",created_at AS "createdAt"`,
        [newId(), vehicleId, customerId, actorId, changeReason ?? null]);
      return inserted.rows[0];
    });
  },
  async history(vehicleId: string): Promise<RelationshipHistoryRow[]> {
    const result = await query<RelationshipHistoryRow>(`SELECT r.id,r.vehicle_id AS "vehicleId",r.customer_id AS "customerId",r.started_at AS "startedAt",r.ended_at AS "endedAt",r.change_reason AS "changeReason",r.created_at AS "createdAt",
      jsonb_build_object(${`'id',c.id,'identifier',c.identifier,'type',c.type,'displayName',c.display_name,'phone',c.phone,'trackingToken',c.tracking_token,'alternatePhone',c.alternate_phone,'nationalId',c.national_id,'registrationNumber',c.registration_number,'contactPerson',c.contact_person,'notes',c.notes,'createdAt',c.created_at,'updatedAt',c.updated_at`}) AS customer,
      jsonb_build_object('id',e.id,'fullName',e.full_name) AS "createdBy"
      FROM vehicle_customer_relationships r JOIN customers c ON c.id=r.customer_id JOIN employees e ON e.id=r.created_by_id WHERE r.vehicle_id=$1 ORDER BY r.started_at DESC`, [vehicleId]);
    return result.rows;
  },
};

function isUniqueViolation(error: unknown): error is { code: string } { return typeof error === "object" && error !== null && "code" in error && error.code === "23505"; }
function escapeLike(value: string) { return value.replace(/[\\%_]/g, "\\$&"); }
