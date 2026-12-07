import { newId, withTransaction } from "@/lib/db";
import { followingShipmentStatus } from "@/lib/transport/status-transition";
import type { PoolClient } from "pg";
import { normalizePartNumber } from "./part";
type VesselShipmentStatus = "PREPARING"|"LOADED_ON_VESSEL"|"AT_SEA"|"ARRIVED_AT_BANDAR_LENGEH";

const targets: Record<VesselShipmentStatus, "LOADED_ON_VESSEL" | "AT_SEA" | "QUEUED_FOR_UNLOADING" | null> = {
  PREPARING: null,
  LOADED_ON_VESSEL: "LOADED_ON_VESSEL",
  AT_SEA: "AT_SEA",
  ARRIVED_AT_BANDAR_LENGEH: "QUEUED_FOR_UNLOADING",
};
const previous: Record<VesselShipmentStatus, VesselShipmentStatus | null> = {
  PREPARING: null,
  LOADED_ON_VESSEL: "PREPARING",
  AT_SEA: "LOADED_ON_VESSEL",
  ARRIVED_AT_BANDAR_LENGEH: "AT_SEA",
};

export class VesselError extends Error {
  constructor(public code: string, message: string, public status = 409) {
    super(message);
    this.name = "VesselError";
  }
}

type LockedCase = { id: string; status: string; lifecycle: string };

export async function changeStatusWithinTransaction(
  tx: PoolClient,
  id: string,
  status: VesselShipmentStatus,
  actorId: string,
) {
  const locked = await tx.query<{id:string;identifier:string;status:VesselShipmentStatus}>(`SELECT id,identifier,status FROM vessel_shipments WHERE id=$1 FOR UPDATE`,[id]);
  const vessel = locked.rows[0];
  if (!vessel) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);
  if (vessel.status === status) throw new VesselError("SAME_STATUS", "Vessel shipment already has this status");
  if (previous[status] !== vessel.status) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");
  const target = targets[status];
  if (!target) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");

  const casesResult = await tx.query<LockedCase>(`
    SELECT sc.id, sc.status, sc.lifecycle
    FROM "vessel_shipment_case_assignments" a
    JOIN "shipment_cases" sc ON sc."id" = a."shipment_case_id"
    WHERE a."vessel_shipment_id" = $1 AND a."arrived_at" IS NULL
    ORDER BY sc."id" FOR UPDATE OF sc`,[id]);
  const cases=casesResult.rows;
  const invalidCase = cases.find(item => item.lifecycle !== "OPEN" || followingShipmentStatus(item.status) !== target);
  if (invalidCase) {
    throw new VesselError("INVALID_CASE_TRANSITION", "One or more assigned shipment statuses cannot advance with this vessel.");
  }

  const caseIds = cases.map(item => item.id);
  if (caseIds.length) {
    const updated = await tx.query(`UPDATE shipment_cases SET status=$2,updated_at=now() WHERE id=ANY($1::text[]) AND lifecycle='OPEN'`,[caseIds,target]);
    if (updated.rowCount !== caseIds.length) {
      throw new VesselError("CONCURRENT_CHANGE", "Vessel or case status changed concurrently; reload and review the manifest.");
    }
    for (const item of cases) await tx.query(`INSERT INTO shipment_status_history (id,shipment_case_id,from_status,to_status,actor_id,reason) VALUES ($1,$2,$3,$4,$5,$6)`,
      [newId(),item.id,item.status,target,actorId,`Vessel shipment ${vessel.identifier} status update`]);
  }

  await tx.query(`UPDATE vessel_shipments SET status=$2,updated_at=now() WHERE id=$1`,[id,status]);
  await tx.query(`INSERT INTO vessel_shipment_status_history (id,vessel_shipment_id,from_status,to_status,actor_id) VALUES ($1,$2,$3,$4,$5)`,[newId(),id,vessel.status,status,actorId]);
  if (status === "ARRIVED_AT_BANDAR_LENGEH" && caseIds.length) {
    await tx.query(`UPDATE vessel_shipment_case_assignments SET arrived_at=now() WHERE vessel_shipment_id=$1 AND shipment_case_id=ANY($2::text[]) AND arrived_at IS NULL`,[id,caseIds]);
  }
  return { changed: caseIds.length, changedCaseIds: caseIds, skipped: [] as string[] };
}

export const vesselService = {
  async updatePart(id: string, value: unknown, actorId: string) {
    let partNumber: string | null;
    try { partNumber = normalizePartNumber(value); }
    catch (error) { throw new VesselError("INVALID_PART", error instanceof Error ? error.message : "شماره پارت معتبر نیست.", 400); }
    return withTransaction(async tx => {
      const found = await tx.query<{id:string;partNumber:string|null;status:VesselShipmentStatus}>(
        `SELECT id,part_number::text AS "partNumber",status FROM vessel_shipments WHERE id=$1 FOR UPDATE`,[id]);
      const current = found.rows[0];
      if (!current) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);
      if (current.partNumber === partNumber) return current;
      await tx.query(`INSERT INTO vessel_shipment_part_history (id,vessel_shipment_id,previous_part_number,new_part_number,actor_id) VALUES ($1,$2,$3,$4,$5)`,
        [newId(),id,current.partNumber,partNumber,actorId]);
      const updated = await tx.query<{id:string;partNumber:string|null}>(
        `UPDATE vessel_shipments SET part_number=$2,updated_at=now() WHERE id=$1 RETURNING id,part_number::text AS "partNumber"`,[id,partNumber]);
      return updated.rows[0];
    });
  },
  async changeStatus(id: string, status: VesselShipmentStatus, actorId: string) {
    try {
      return await withTransaction(
        tx => changeStatusWithinTransaction(tx, id, status, actorId),
      );
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && (error.code === "40001" || error.code === "40P01")) {
        throw new VesselError("CONCURRENT_CHANGE", "Vessel or case status changed concurrently; reload and review the manifest.");
      }
      throw error;
    }
  },
};
