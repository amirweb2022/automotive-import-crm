import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import type { VehicleInput } from "./validation";
import { tehranDateTimeRange } from "@/lib/date-only";

export const vehicleRepository = {
  create(data: VehicleInput) {
    const { chassisSuffix, ...vehicleData } = data;
    return prisma.$transaction(async tx => tx.vehicle.create({ data: { ...vehicleData, vin: chassisSuffix, identifier: await nextTransportIdentifier(tx, "vehicle") } }));
  },
  update(id: string, data: { manufacturer?: string | null; model?: string | null; modelYear?: number | null; exteriorColor?: string | null; notes?: string | null }) {
    return prisma.vehicle.update({ where: { id }, data });
  },
  findById(id: string) {
    return prisma.vehicle.findUnique({
      where: { id },
      include: {
        ownershipHistory: { include: { owner: { select: { displayName: true } }, previousOwner: { select: { displayName: true } }, registeredBy: { select: { fullName: true } } }, orderBy: [{ effectiveAt: "desc" }, { createdAt: "desc" }] },
        customerRelationships: {
          include: { customer: true, createdBy: { select: { fullName: true } } },
          orderBy: { startedAt: "desc" },
        },
        shipmentCases: {
          include: {
            vesselAssignments: { include: { vesselShipment: { select: { id: true, identifier: true, vesselName: true } } } },
            handovers: true,
            parkingHistory: { orderBy: { occurredAt: "desc" }, take: 1 },
            clearanceProcess: { select: { id: true, identifier: true, completedAt: true, steps: { select: { completedAt: true, isRequired: true } } } },
            statusHistory: { orderBy: { occurredAt: "desc" }, take: 1 },
            transportLegs: { where: { endedAt: null }, include: { seaAssignment: { include: { voyage: true } }, roadAssignment: { include: { trip: { include: { carrier: true } } } } } },
          },
          orderBy: { createdAt: "desc" },
        },
        costs: { include: { category: true }, orderBy: { createdAt: "asc" } },
      },
    });
  },
  async search(query: string, page: number, pageSize: number, from?: string, to?: string) {
    const where: Prisma.VehicleWhereInput = { ...(query
      ? { OR: [
          { vin: { contains: query, mode: "insensitive" } },
          { manufacturer: { contains: query, mode: "insensitive" } },
          { model: { contains: query, mode: "insensitive" } },
        ] } : {}), ...((from || to) ? { createdAt: tehranDateTimeRange(from, to) } : {}) };
    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({ where, include: { costs: { include: { category: true }, orderBy: { createdAt: "asc" } }, shipmentCases: { select: { portEntryAt: true }, orderBy: { createdAt: "desc" }, take: 1 } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.vehicle.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  },
};
