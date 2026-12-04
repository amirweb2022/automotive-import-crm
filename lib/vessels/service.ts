import { prisma } from "@/lib/prisma";
import { followingShipmentStatus } from "@/lib/transport/status-transition";
import { Prisma, type VesselShipmentStatus } from "@/generated/prisma/client";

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

export const vesselService = {
  async changeStatus(id: string, status: VesselShipmentStatus, actorId: string) {
    try {
      return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "vessel_shipments" WHERE "id" = ${id} FOR UPDATE
      `;
      if (!locked[0]) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);
      const vessel = await tx.vesselShipment.findUnique({
        where: { id },
        include: { assignments: { where: { arrivedAt: null }, select: { shipmentCaseId: true } } },
      });
      if (!vessel) throw new VesselError("NOT_FOUND", "Vessel shipment not found", 404);
      if (vessel.status === status) throw new VesselError("SAME_STATUS", "Vessel shipment already has this status");
      if (previous[status] !== vessel.status) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");
      const target = targets[status];
      if (!target) throw new VesselError("INVALID_TRANSITION", "Invalid vessel status transition");

      const skipped: string[] = [];
      const changed: string[] = [];
      for (const assignment of vessel.assignments) {
        const shipmentCase = await tx.shipmentCase.findUnique({
          where: { id: assignment.shipmentCaseId },
          select: { status: true, lifecycle: true },
        });
        if (!shipmentCase || shipmentCase.lifecycle !== "OPEN" || followingShipmentStatus(shipmentCase.status) !== target) {
          skipped.push(assignment.shipmentCaseId);
          continue;
        }
        const update = await tx.shipmentCase.updateMany({
          where: { id: assignment.shipmentCaseId, status: shipmentCase.status, lifecycle: "OPEN" },
          data: { status: target },
        });
        if (!update.count) {
          skipped.push(assignment.shipmentCaseId);
          continue;
        }
        await tx.shipmentStatusHistory.create({
          data: {
            shipmentCaseId: assignment.shipmentCaseId,
            fromStatus: shipmentCase.status,
            toStatus: target,
            actorId,
            reason: `Vessel shipment ${vessel.identifier} status update`,
          },
        });
        changed.push(assignment.shipmentCaseId);
      }

      await tx.vesselShipment.update({ where: { id }, data: { status } });
      await tx.vesselShipmentStatusHistory.create({
        data: { vesselShipmentId: id, fromStatus: vessel.status, toStatus: status, actorId },
      });
      if (status === "ARRIVED_AT_BANDAR_LENGEH" && changed.length) {
        await tx.vesselShipmentCaseAssignment.updateMany({
          where: { vesselShipmentId: id, shipmentCaseId: { in: changed }, arrivedAt: null },
          data: { arrivedAt: new Date() },
        });
      }
      return { changed: changed.length, changedCaseIds: changed, skipped };
      }, { isolationLevel: "Serializable", timeout: 60_000 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new VesselError("CONCURRENT_CHANGE", "Vessel or case status changed concurrently; reload and review the manifest.");
      }
      throw error;
    }
  },
};
