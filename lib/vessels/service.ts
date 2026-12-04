import { prisma } from "@/lib/prisma";
import { followingShipmentStatus } from "@/lib/transport/status-transition";
import { Prisma, type ShipmentStatus, type VesselShipmentStatus } from "@/generated/prisma/client";

const targets: Record<VesselShipmentStatus, "LOADED_ON_VESSEL" | "AT_SEA" | "UNLOADED_AT_LENGEH" | null> = {
  PREPARING: null,
  LOADED_ON_VESSEL: "LOADED_ON_VESSEL",
  AT_SEA: "AT_SEA",
  ARRIVED_AT_BANDAR_LENGEH: "UNLOADED_AT_LENGEH",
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
  tx: Prisma.TransactionClient,
  id: string,
  status: VesselShipmentStatus,
  actorId: string,
) {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "vessel_shipments" WHERE "id" = ${id} FOR UPDATE
  `;
  if (!locked[0]) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);

  const vessel = await tx.vesselShipment.findUnique({ where: { id }, select: { id: true, identifier: true, status: true } });
  if (!vessel) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);
  if (vessel.status === status) throw new VesselError("SAME_STATUS", "Vessel shipment already has this status");
  if (previous[status] !== vessel.status) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");
  const target = targets[status];
  if (!target) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");

  const cases = await tx.$queryRaw<LockedCase[]>`
    SELECT sc."id", sc."status", sc."lifecycle"
    FROM "vessel_shipment_case_assignments" a
    JOIN "shipment_cases" sc ON sc."id" = a."shipment_case_id"
    WHERE a."vessel_shipment_id" = ${id} AND a."arrived_at" IS NULL
    ORDER BY sc."id"
    FOR UPDATE OF sc
  `;
  const invalidCase = cases.find(item => item.lifecycle !== "OPEN" || followingShipmentStatus(item.status) !== target);
  if (invalidCase) {
    throw new VesselError("INVALID_CASE_TRANSITION", "One or more assigned shipment statuses cannot advance with this vessel.");
  }

  const caseIds = cases.map(item => item.id);
  if (caseIds.length) {
    const updated = await tx.shipmentCase.updateMany({
      where: { id: { in: caseIds }, lifecycle: "OPEN", status: cases[0].status as ShipmentStatus },
      data: { status: target },
    });
    if (updated.count !== caseIds.length) {
      throw new VesselError("CONCURRENT_CHANGE", "Vessel or case status changed concurrently; reload and review the manifest.");
    }
    await tx.shipmentStatusHistory.createMany({
      data: cases.map(item => ({
        shipmentCaseId: item.id,
        fromStatus: item.status as ShipmentStatus,
        toStatus: target,
        actorId,
        reason: `Vessel shipment ${vessel.identifier} status update`,
      })),
    });
  }

  await tx.vesselShipment.update({ where: { id }, data: { status } });
  await tx.vesselShipmentStatusHistory.create({
    data: { vesselShipmentId: id, fromStatus: vessel.status, toStatus: status, actorId },
  });
  if (status === "ARRIVED_AT_BANDAR_LENGEH" && caseIds.length) {
    await tx.vesselShipmentCaseAssignment.updateMany({
      where: { vesselShipmentId: id, shipmentCaseId: { in: caseIds }, arrivedAt: null },
      data: { arrivedAt: new Date() },
    });
  }
  return { changed: caseIds.length, changedCaseIds: caseIds, skipped: [] as string[] };
}

export const vesselService = {
  async changeStatus(id: string, status: VesselShipmentStatus, actorId: string) {
    try {
      return await prisma.$transaction(
        tx => changeStatusWithinTransaction(tx, id, status, actorId),
        { isolationLevel: "Serializable", timeout: 30_000 },
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new VesselError("CONCURRENT_CHANGE", "Vessel or case status changed concurrently; reload and review the manifest.");
      }
      throw error;
    }
  },
};
