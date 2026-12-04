import { ClearanceResponsibility, Prisma, ShipmentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { nextTransportIdentifier } from "./identifiers";
import { followingShipmentStatus } from "./status-transition";
import type { CaseInput, CarrierInput, TripInput, VoyageInput } from "./validation";

export class TransportError extends Error { constructor(public code: string, message: string, public status = 409) { super(message); } }
const list = <T,>(items: T[], total: number, page: number, pageSize: number) => ({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });

async function transitionBatchInTransaction(
  tx: Prisma.TransactionClient,
  ids: string[],
  toStatus: ShipmentStatus,
  actorId: string,
  reason?: string | null,
  allowAnyStatus = false,
) {
  const caseIds = [...new Set(ids)].sort();
  if (!caseIds.length) return [];

  const locked = await tx.$queryRaw<{ id: string; status: ShipmentStatus; lifecycle: string; clearanceResponsibility: ClearanceResponsibility | null }[]>`
    SELECT "id", "status", "lifecycle", "clearance_responsibility" AS "clearanceResponsibility"
    FROM "shipment_cases"
    WHERE "id" = ANY(${caseIds}::text[])
    ORDER BY "id"
    FOR UPDATE
  `;
  if (locked.length !== caseIds.length) throw new TransportError("NOT_FOUND", "One or more shipment cases were not found", 404);
  for (const current of locked) {
    if (current.lifecycle !== "OPEN" || (!allowAnyStatus && followingShipmentStatus(current.status) !== toStatus)) {
      throw new TransportError("INVALID_TRANSITION", `Transition from ${current.status} to ${toStatus} is not allowed`);
    }
    if (toStatus === "IN_CLEARANCE" || toStatus === "CLEARED") {
      if (current.clearanceResponsibility !== "COMPANY") throw new TransportError("COMPANY_CLEARANCE_REQUIRED", "Company clearance responsibility is required for this transition");
      const process = await tx.clearanceProcess.findUnique({ where: { shipmentCaseId: current.id }, select: { completedAt: true } });
      if (!process || (toStatus === "CLEARED" && !process.completedAt)) throw new TransportError("CLEARANCE_INCOMPLETE", "A valid company clearance process is required for this status");
    }
  }

  await tx.shipmentCase.updateMany({ where: { id: { in: caseIds }, lifecycle: "OPEN" }, data: { status: toStatus } });
  return tx.shipmentStatusHistory.createManyAndReturn({
    data: locked.map(current => ({ shipmentCaseId: current.id, fromStatus: current.status, toStatus, actorId, reason: reason ?? null })),
    select: { id: true, shipmentCaseId: true, occurredAt: true },
  });

}

async function assignVoyageCasesInTransaction(tx: Prisma.TransactionClient, voyageId: string, caseIds: string[], actorId: string) {
  const ids = [...new Set(caseIds)].sort();
  if (!ids.length) return [];
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "shipment_cases" WHERE "id" = ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;
  if (locked.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be open and received in Dubai");
  const cases = await tx.shipmentCase.findMany({ where: { id: { in: ids }, lifecycle: "OPEN", status: "RECEIVED_IN_DUBAI" }, select: { id: true } });
  if (cases.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be open and received in Dubai");
  const active = await tx.transportLeg.count({ where: { shipmentCaseId: { in: ids }, endedAt: null } });
  if (active) throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
  const [maxSequences, assignments] = await Promise.all([
    tx.transportLeg.groupBy({ by: ["shipmentCaseId"], where: { shipmentCaseId: { in: ids } }, _max: { sequence: true } }),
    tx.seaVoyageCaseAssignment.createManyAndReturn({ data: ids.map(shipmentCaseId => ({ voyageId, shipmentCaseId, actorId })), select: { id: true, shipmentCaseId: true } }),
  ]);
  const maxByCase = new Map(maxSequences.map(row => [row.shipmentCaseId, row._max.sequence ?? 0]));
  await tx.transportLeg.createMany({ data: assignments.map(assignment => ({
    shipmentCaseId: assignment.shipmentCaseId,
    mode: "SEA",
    sequence: (maxByCase.get(assignment.shipmentCaseId) ?? 0) + 1,
    seaVoyageAssignmentId: assignment.id,
  })) });
  return assignments;
}

async function createRoadAssignmentsInTransaction(tx: Prisma.TransactionClient, tripId: string, cases: { id: string }[], actorId: string) {
  const ids = cases.map(item => item.id).sort();
  if (!ids.length) return [];
  const [maxSequences, assignments] = await Promise.all([
    tx.transportLeg.groupBy({ by: ["shipmentCaseId"], where: { shipmentCaseId: { in: ids } }, _max: { sequence: true } }),
    tx.carrierTripCaseAssignment.createManyAndReturn({ data: ids.map(shipmentCaseId => ({ tripId, shipmentCaseId, actorId })), select: { id: true, shipmentCaseId: true } }),
  ]);
  const maxByCase = new Map(maxSequences.map(row => [row.shipmentCaseId, row._max.sequence ?? 0]));
  await tx.transportLeg.createMany({ data: assignments.map(assignment => ({
    shipmentCaseId: assignment.shipmentCaseId,
    mode: "ROAD",
    sequence: (maxByCase.get(assignment.shipmentCaseId) ?? 0) + 1,
    carrierTripAssignmentId: assignment.id,
  })) });
  return assignments;
}

export const transportService = {
  async updateClearanceResponsibility(id: string, value: ClearanceResponsibility, actorId: string, reason: string) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }[]>`SELECT "lifecycle", "status", "clearance_responsibility" AS "clearanceResponsibility" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const c = rows[0]; if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN") throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.clearanceResponsibility === value) throw new TransportError("NO_CHANGE", "Clearance responsibility is already set to this value");
      if (value === "CUSTOMER" && (c.status === "IN_CLEARANCE" || c.status === "CLEARED" || await tx.clearanceProcess.findUnique({ where: { shipmentCaseId: id } }))) throw new TransportError("CLEARANCE_STARTED", "Customer responsibility cannot be selected after company clearance has started");
      if (value === "COMPANY" && (await tx.documentHandover.findUnique({ where: { shipmentCaseId: id } }))) throw new TransportError("HANDOVER_EXISTS", "Company responsibility cannot be selected after document handover");
      await tx.shipmentCase.update({ where: { id }, data: { clearanceResponsibility: value } });
      return tx.clearanceResponsibilityHistory.create({ data: { shipmentCaseId: id, previousValue: c.clearanceResponsibility, newValue: value, actorId, reason } });
    });
  },
  async recordHandover(id: string, input: { recipientName: string; handedOverAt: Date; notes?: string | null; closeCase?: boolean; closureReason?: string | null }, actorId: string) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }[]>`SELECT "lifecycle", "status", "clearance_responsibility" AS "clearanceResponsibility" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const c = rows[0]; if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN") throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.status !== "ARRIVED_BEHIND_FENCE" && c.status !== "IN_CLEARANCE" && c.status !== "CLEARED") throw new TransportError("NOT_ARRIVED", "Document handover requires behind-fence arrival");
      if (!c.clearanceResponsibility) throw new TransportError("RESPONSIBILITY_REQUIRED", "Set clearance responsibility before document handover");
      if (c.clearanceResponsibility === "COMPANY" && (c.status !== "CLEARED" || !(await tx.clearanceProcess.findFirst({ where: { shipmentCaseId: id, completedAt: { not: null } } })))) throw new TransportError("CLEARANCE_INCOMPLETE", "Company clearance must be completed before document handover");
      if (await tx.documentHandover.findUnique({ where: { shipmentCaseId: id } })) throw new TransportError("DUPLICATE_HANDOVER", "Document handover has already been recorded");
      const { closeCase, closureReason, ...handoverInput } = input;
      const handover = await tx.documentHandover.create({ data: { shipmentCaseId: id, ...handoverInput, createdById: actorId } });
      if (closeCase) {
        await tx.shipmentCase.update({ where: { id }, data: { lifecycle: "CLOSED", closedAt: new Date(), closedById: actorId, closureReason: closureReason ?? null } });
        await tx.shipmentCaseLifecycleHistory.create({ data: { shipmentCaseId: id, fromLifecycle: "OPEN", toLifecycle: "CLOSED", actorId, reason: closureReason ?? null } });
      }
      return handover;
    });
  },
  async closeCase(id: string, actorId: string, reason?: string | null) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; status: ShipmentStatus; clearanceResponsibility: ClearanceResponsibility | null }[]>`SELECT "lifecycle", "status", "clearance_responsibility" AS "clearanceResponsibility" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const c = rows[0]; if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN") throw new TransportError("DUPLICATE_CLOSURE", "Shipment case is already closed");
      if (c.status !== "ARRIVED_BEHIND_FENCE" && c.status !== "CLEARED") throw new TransportError("NOT_ARRIVED", "Shipment case must arrive behind the customs fence before closure");
      if (!c.clearanceResponsibility) throw new TransportError("RESPONSIBILITY_REQUIRED", "Set clearance responsibility before closure");
      if (!(await tx.documentHandover.findUnique({ where: { shipmentCaseId: id } })) ) throw new TransportError("HANDOVER_REQUIRED", "Document handover is required before closure");
      if (c.clearanceResponsibility === "COMPANY" && (c.status !== "CLEARED" || !(await tx.clearanceProcess.findFirst({ where: { shipmentCaseId: id, completedAt: { not: null } } })))) throw new TransportError("CLEARANCE_INCOMPLETE", "Company clearance must be completed before closure");
      const updated = await tx.shipmentCase.update({ where: { id }, data: { lifecycle: "CLOSED", closedAt: new Date(), closedById: actorId, closureReason: reason ?? null } });
      await tx.shipmentCaseLifecycleHistory.create({ data: { shipmentCaseId: id, fromLifecycle: "OPEN", toLifecycle: "CLOSED", actorId, reason: reason ?? null } });
      return updated;
    });
  },
  async reopenCase(id: string, actorId: string, reason: string) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; vehicleId: string }[]>`SELECT "lifecycle", "vehicle_id" AS "vehicleId" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const current = rows[0];
      if (!current) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (current.lifecycle !== "CLOSED") throw new TransportError("CASE_OPEN", "Shipment case is already open");
      await tx.$queryRaw`SELECT "id" FROM "vehicles" WHERE "id" = ${current.vehicleId} FOR UPDATE`;
      const existing = await tx.shipmentCase.findFirst({ where: { vehicleId: current.vehicleId, lifecycle: "OPEN", id: { not: id } }, select: { id: true } });
      if (existing) throw new TransportError("VEHICLE_ALREADY_IN_CASE", "The vehicle already has another open shipment case");
      const updated = await tx.shipmentCase.update({ where: { id }, data: { lifecycle: "OPEN" } });
      await tx.shipmentCaseLifecycleHistory.create({ data: { shipmentCaseId: id, fromLifecycle: "CLOSED", toLifecycle: "OPEN", actorId, reason } });
      return updated;
    });
  },
  async reviseEta(id: string, value: Date, actorId: string, reason?: string | null) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; status: ShipmentStatus; estimatedArrivalAt: Date | null }[]>`SELECT "lifecycle", "status", "estimated_arrival_at" AS "estimatedArrivalAt" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const c = rows[0]; if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN") throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.status === "CLEARED") throw new TransportError("CASE_COMPLETE", "ETA cannot be changed after clearance");
      await tx.shipmentCase.update({ where: { id }, data: { estimatedArrivalAt: value } });
      return tx.shipmentEtaHistory.create({ data: { shipmentCaseId: id, previousValue: c.estimatedArrivalAt, newValue: value, actorId, reason: reason ?? null } });
    });
  },
  async reviseParking(id: string, value: string, actorId: string, reason?: string | null) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ lifecycle: string; status: ShipmentStatus }[]>`SELECT "lifecycle", "status" FROM "shipment_cases" WHERE "id" = ${id} FOR UPDATE`;
      const c = rows[0]; if (!c) throw new TransportError("NOT_FOUND", "Shipment case not found", 404);
      if (c.lifecycle !== "OPEN") throw new TransportError("CASE_CLOSED", "Closed case cannot be changed");
      if (c.status !== "ARRIVED_BEHIND_FENCE" && c.status !== "IN_CLEARANCE" && c.status !== "CLEARED") throw new TransportError("NOT_ARRIVED", "Parking location can only be recorded after behind-fence arrival");
      const previous = await tx.shipmentParkingHistory.findFirst({ where: { shipmentCaseId: id }, orderBy: { occurredAt: "desc" }, select: { newValue: true } });
      if (previous && !reason?.trim()) throw new TransportError("CORRECTION_REASON_REQUIRED", "A reason is required when correcting a parking location", 400);
      return tx.shipmentParkingHistory.create({ data: { shipmentCaseId: id, previousValue: previous?.newValue ?? null, newValue: value, actorId, reason: reason ?? null } });
    });
  },
  async transitionInTransaction(tx: Prisma.TransactionClient, id: string, toStatus: ShipmentStatus, actorId: string, reason?: string | null, allowAnyStatus = false) {
    const [history] = await transitionBatchInTransaction(tx, [id], toStatus, actorId, reason, allowAnyStatus);
    return history;
  },
  async createCase(data: CaseInput, actorId: string) {
    return prisma.$transaction(async (tx) => {
      const { vehicleId, ...caseData } = data;
      const vehicles = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "vehicles" WHERE "id" = ${vehicleId} ORDER BY "id" FOR UPDATE`;
      if (!vehicles.length) throw new TransportError("VEHICLE_NOT_FOUND", "The selected vehicle was not found", 404);
      const openCase = await tx.shipmentCase.findFirst({ where: { vehicleId, lifecycle: "OPEN" }, select: { id: true } });
      if (openCase) throw new TransportError("VEHICLE_ALREADY_IN_CASE", "The vehicle already has an open shipment case");
      const record = await tx.shipmentCase.create({ data: { ...caseData, vehicleId, vehicleAssignedById: actorId, identifier: await nextTransportIdentifier(tx, "shipmentCase"), status: "RECEIVED_IN_DUBAI" } });
      await tx.shipmentStatusHistory.create({ data: { shipmentCaseId: record.id, toStatus: record.status, actorId, reason: "Shipment case created" } });
      if (data.clearanceResponsibility) await tx.clearanceResponsibilityHistory.create({ data: { shipmentCaseId: record.id, newValue: data.clearanceResponsibility, actorId, reason: "Selected when case was created" } });
      return tx.shipmentCase.findUniqueOrThrow({ where: { id: record.id }, include: { vehicle: true } });
    });
  },
  async listCases(q: string, page: number, pageSize: number) {
    const where: Prisma.ShipmentCaseWhereInput = q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { vehicle: { vin: { contains: q, mode: "insensitive" } } }, { vehicle: { identifier: { contains: q, mode: "insensitive" } } }] } : {};
    const [items, total] = await Promise.all([prisma.shipmentCase.findMany({ where, include: { vehicle: true }, orderBy: { updatedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }), prisma.shipmentCase.count({ where })]); return list(items, total, page, pageSize);
  },
  async selectableVehicles(q: string, page: number, pageSize: number) {
    const where: Prisma.VehicleWhereInput = {
      shipmentCases: { none: { lifecycle: "OPEN" } },
      ...(q ? { OR: [{ vin: { contains: q, mode: "insensitive" } }, { manufacturer: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }] } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({ where, select: { id: true, identifier: true, vin: true, manufacturer: true, model: true, modelYear: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.vehicle.count({ where }),
    ]);
    return list(items, total, page, pageSize);
  },
  async searchableVehicles(q: string, page: number, pageSize: number) {
    const where: Prisma.VehicleWhereInput = q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { vin: { contains: q, mode: "insensitive" } }, { manufacturer: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }] } : {};
    const [items, total] = await Promise.all([
      prisma.vehicle.findMany({ where, select: { id: true, identifier: true, vin: true, manufacturer: true, model: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.vehicle.count({ where }),
    ]);
    return list(items, total, page, pageSize);
  },
  async selectableTripCases(q: string, page: number, pageSize: number) {
    const where: Prisma.ShipmentCaseWhereInput = { lifecycle: "OPEN", status: "WAITING_FOR_CARRIER", transportLegs: { none: { endedAt: null } }, ...(q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { vehicle: { vin: { contains: q, mode: "insensitive" } } }, { vehicle: { identifier: { contains: q, mode: "insensitive" } } }] } : {}) };
    const [items, total] = await Promise.all([prisma.shipmentCase.findMany({ where, include: { vehicle: true }, orderBy: { updatedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }), prisma.shipmentCase.count({ where })]);
    return list(items, total, page, pageSize);
  },
  async selectableVoyageCases(q: string, page: number, pageSize: number) {
    const where: Prisma.ShipmentCaseWhereInput = { lifecycle: "OPEN", status: "RECEIVED_IN_DUBAI", transportLegs: { none: { endedAt: null } }, ...(q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { vehicle: { vin: { contains: q, mode: "insensitive" } } }, { vehicle: { identifier: { contains: q, mode: "insensitive" } } }] } : {}) };
    const [items, total] = await Promise.all([prisma.shipmentCase.findMany({ where, include: { vehicle: true }, orderBy: { updatedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }), prisma.shipmentCase.count({ where })]);
    return list(items, total, page, pageSize);
  },
  getCase(id: string) { return prisma.shipmentCase.findUnique({ where: { id }, include: { vehicle: { include: { customerRelationships: { where: { endedAt: null }, include: { customer: true }, take: 1 } } }, closedBy: { select: { fullName: true } }, lifecycleHistory: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }, handovers: { include: { createdBy: { select: { fullName: true } } }, orderBy: { createdAt: "asc" } }, clearanceResponsibilityHistory: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }, etaHistory: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }, parkingHistory: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }, clearanceProcess: { select: { id: true, identifier: true, completedAt: true, steps: { select: { completedAt: true, isRequired: true } } } }, statusHistory: { include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }, transportLegs: { include: { seaAssignment: { include: { voyage: true } }, roadAssignment: { include: { trip: { include: { carrier: true } } } } }, orderBy: { sequence: "asc" } } } }); },
  async transition(id: string, toStatus: ShipmentStatus, actorId: string, reason?: string | null) {
    return prisma.$transaction((tx) => this.transitionInTransaction(tx, id, toStatus, actorId, reason));
  },
  async setStatus(id: string, toStatus: ShipmentStatus, actorId: string, reason?: string | null) {
    return prisma.$transaction((tx) => this.transitionInTransaction(tx, id, toStatus, actorId, reason, true));
  },
  async transitionEligible(ids: string[], toStatus: ShipmentStatus, actorId: string, reason?: string | null) {
    const updated: string[] = []; const skipped: string[] = [];
    for (let offset = 0; offset < ids.length; offset += 50) {
      for (const id of ids.slice(offset, offset + 50)) {
        try { await this.transition(id, toStatus, actorId, reason); updated.push(id); }
        catch (error) { if (error instanceof TransportError && ["INVALID_TRANSITION", "COMPANY_CLEARANCE_REQUIRED", "NOT_FOUND"].includes(error.code)) skipped.push(id); else throw error; }
      }
    }
    return { updated, skipped };
  },
  async setStatusEligible(ids: string[], toStatus: ShipmentStatus, actorId: string, reason?: string | null) {
    const updated: string[] = []; const skipped: string[] = [];
    for (let offset = 0; offset < ids.length; offset += 50) {
      for (const id of ids.slice(offset, offset + 50)) {
        try { await this.setStatus(id, toStatus, actorId, reason); updated.push(id); }
        catch (error) { if (error instanceof TransportError && ["INVALID_TRANSITION", "COMPANY_CLEARANCE_REQUIRED", "CLEARANCE_INCOMPLETE", "NOT_FOUND"].includes(error.code)) skipped.push(id); else throw error; }
      }
    }
    return { updated, skipped };
  },
  statusHistory(id: string) { return prisma.shipmentStatusHistory.findMany({ where: { shipmentCaseId: id }, include: { actor: { select: { fullName: true } } }, orderBy: { occurredAt: "asc" } }); },
  async createVoyage(data: VoyageInput, actorId?: string) {
    return prisma.$transaction(async tx => {
      const { shipmentCaseIds, ...voyageData } = data;
      const voyage = await tx.seaVoyage.create({ data: { ...voyageData, identifier: await nextTransportIdentifier(tx, "voyage") } });
      if (shipmentCaseIds?.length) {
        if (!actorId) throw new TransportError("ACTOR_REQUIRED", "An employee is required to assign voyage cases", 401);
        await assignVoyageCasesInTransaction(tx, voyage.id, shipmentCaseIds, actorId);
      }
      return voyage;
    });
  },
  async updateVoyage(id: string, data: { vesselName?: string; estimatedDepartureAt?: Date; estimatedArrivalAt?: Date; shipmentCaseIds?: string[]; notes?: string | null }, actorId: string) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ actualDepartureAt: Date | null }[]>`SELECT "actual_departure_at" AS "actualDepartureAt" FROM "sea_voyages" WHERE "id" = ${id} FOR UPDATE`;
      const current = rows[0];
      if (!current) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (current.actualDepartureAt && (data.vesselName || data.estimatedDepartureAt || data.estimatedArrivalAt || data.shipmentCaseIds?.length)) throw new TransportError("VOYAGE_DEPARTED", "Voyage details and manifest cannot change after departure");
      const { shipmentCaseIds, ...voyageData } = data;
      const updated = await tx.seaVoyage.update({ where: { id }, data: voyageData });
      if (shipmentCaseIds?.length) await assignVoyageCasesInTransaction(tx, id, shipmentCaseIds, actorId);
      return updated;
    });
  },
  async removeVoyageAssignment(voyageId:string,assignmentId:string) { return prisma.$transaction(async tx=>{const voyages=await tx.$queryRaw<{actualDepartureAt:Date|null}[]>`SELECT "actual_departure_at" AS "actualDepartureAt" FROM "sea_voyages" WHERE "id" = ${voyageId} FOR UPDATE`;if(!voyages[0])throw new TransportError("NOT_FOUND","Voyage not found",404);if(voyages[0].actualDepartureAt)throw new TransportError("VOYAGE_DEPARTED","Assignments can only be removed before departure");const assignment=await tx.seaVoyageCaseAssignment.findFirst({where:{id:assignmentId,voyageId,removedAt:null},include:{shipmentCase:true}});if(!assignment)throw new TransportError("NOT_FOUND","Active assignment not found",404);if(assignment.shipmentCase.status!=="RECEIVED_IN_DUBAI")throw new TransportError("ALREADY_LOADED","A loaded case cannot be removed from the voyage");const at=new Date();await tx.seaVoyageCaseAssignment.update({where:{id:assignment.id},data:{removedAt:at}});await tx.transportLeg.updateMany({where:{seaVoyageAssignmentId:assignment.id,endedAt:null},data:{endedAt:at}});return {id:assignment.id,removedAt:at};}); },
  async listVoyages(q: string, page: number, pageSize: number) { const where = q ? { OR: [{ identifier: { contains: q, mode: "insensitive" as const } }, { vesselName: { contains: q, mode: "insensitive" as const } }] } : {}; const [items,total]=await Promise.all([prisma.seaVoyage.findMany({where,include:{assignments:{where:{removedAt:null},select:{id:true}}},orderBy:{createdAt:"desc"},skip:(page-1)*pageSize,take:pageSize}),prisma.seaVoyage.count({where})]);return list(items.map(item=>({...item,vehicleCount:item.assignments.length})),total,page,pageSize); },
  getVoyage(id: string) { return prisma.seaVoyage.findUnique({ where: { id }, include: { assignments: { include: { shipmentCase: { include: { vehicle: true } } }, orderBy: { assignedAt: "asc" } } } }); },
  async recordVoyageLoading(id:string,actorId:string) {
    return prisma.$transaction(async tx => {
      const voyages = await tx.$queryRaw<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }[]>`
        SELECT "actual_departure_at" AS "actualDepartureAt", "actual_arrival_at" AS "actualArrivalAt"
        FROM "sea_voyages" WHERE "id" = ${id} FOR UPDATE`;
      if (!voyages[0]) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (voyages[0].actualDepartureAt || voyages[0].actualArrivalAt) throw new TransportError("VOYAGE_DEPARTED", "Loading cannot be recorded after departure");
      const assignments = await tx.seaVoyageCaseAssignment.findMany({ where: { voyageId: id, removedAt: null }, select: { shipmentCaseId: true } });
      if (!assignments.length) throw new TransportError("EMPTY_MANIFEST", "Cannot load an empty voyage");
      await transitionBatchInTransaction(tx, assignments.map(a => a.shipmentCaseId), "LOADED_ON_VESSEL", actorId, "Vessel loading confirmed");
      return { loadedCount: assignments.length };
    });
  },
  async assignVoyage(id: string, caseIds: string[], actorId: string) {
    return prisma.$transaction(async tx => {
      const voyages = await tx.$queryRaw<{ actualDepartureAt: Date | null }[]>`SELECT "actual_departure_at" AS "actualDepartureAt" FROM "sea_voyages" WHERE "id" = ${id} FOR UPDATE`;
      if (!voyages[0]) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (voyages[0].actualDepartureAt) throw new TransportError("VOYAGE_DEPARTED", "Cannot assign to a departed voyage");
      return assignVoyageCasesInTransaction(tx, id, caseIds, actorId);
    });
  },
  async updateVoyageMilestones(id: string, departure: Date | null | undefined, arrival: Date | null | undefined, actorId: string) {
    return prisma.$transaction(async tx => {
      const voyages = await tx.$queryRaw<{ actualDepartureAt: Date | null; actualArrivalAt: Date | null }[]>`
        SELECT "actual_departure_at" AS "actualDepartureAt", "actual_arrival_at" AS "actualArrivalAt"
        FROM "sea_voyages" WHERE "id" = ${id} FOR UPDATE`;
      const current = voyages[0];
      if (!current) throw new TransportError("NOT_FOUND", "Voyage not found", 404);
      if (departure && current.actualDepartureAt) throw new TransportError("ALREADY_DEPARTED", "Voyage departure is already recorded");
      if (arrival && (!current.actualDepartureAt || current.actualArrivalAt)) throw new TransportError("INVALID_ARRIVAL", "Record departure first; arrival can only be recorded once");
      if (arrival && current.actualDepartureAt && arrival < current.actualDepartureAt) throw new TransportError("INVALID_ARRIVAL", "Arrival cannot precede departure");
      if (departure === null && current.actualDepartureAt || arrival === null && current.actualArrivalAt) throw new TransportError("INVALID_MILESTONE_CORRECTION", "Recorded milestones cannot be cleared");
      const assignments = await tx.seaVoyageCaseAssignment.findMany({ where: { voyageId: id, removedAt: null }, select: { id: true, shipmentCaseId: true } });
      if ((departure || arrival) && assignments.length === 0) throw new TransportError("EMPTY_MANIFEST", "Cannot record a milestone for an empty voyage");
      const voyage = await tx.seaVoyage.update({ where: { id }, data: { ...(departure !== undefined ? { actualDepartureAt: departure } : {}), ...(arrival !== undefined ? { actualArrivalAt: arrival } : {}) } });
      if (departure) await transitionBatchInTransaction(tx, assignments.map(a => a.shipmentCaseId), "AT_SEA", actorId, "Voyage departure");
      if (arrival) {
        await transitionBatchInTransaction(tx, assignments.map(a => a.shipmentCaseId), "UNLOADED_AT_LENGEH", actorId, "Arrival and unloading at Bandar Lengeh");
        await tx.transportLeg.updateMany({ where: { seaVoyageAssignmentId: { in: assignments.map(a => a.id) }, endedAt: null }, data: { endedAt: new Date() } });
      }
      return voyage;
    });
  },
  async createCarrier(data: CarrierInput) {
    return prisma.$transaction(async tx => tx.carrier.create({ data: { ...data, identifier: await nextTransportIdentifier(tx, "carrier") } }));
  },
  async listCarriers(q: string, page: number, pageSize: number) { const where=q?{OR:[{identifier:{contains:q,mode:"insensitive" as const}},{registrationPlate:{contains:q,mode:"insensitive" as const}},{driverName:{contains:q,mode:"insensitive" as const}}]}:{}; const [items,total]=await Promise.all([prisma.carrier.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*pageSize,take:pageSize}),prisma.carrier.count({where})]);return list(items,total,page,pageSize); },
  async selectableCarriers(q: string, page: number, pageSize: number) { const where=q?{isActive:true,OR:[{identifier:{contains:q,mode:"insensitive" as const}},{registrationPlate:{contains:q,mode:"insensitive" as const}},{driverName:{contains:q,mode:"insensitive" as const}}]}:{isActive:true}; const [items,total]=await Promise.all([prisma.carrier.findMany({where,orderBy:{createdAt:"desc"},skip:(page-1)*pageSize,take:pageSize}),prisma.carrier.count({where})]);return list(items,total,page,pageSize); },
  getCarrier(id: string) { return prisma.carrier.findUnique({where:{id},include:{trips:{include:{_count:{select:{assignments:true}}}}}}); },
  updateCarrier(id:string,data:Partial<CarrierInput>) { return prisma.carrier.update({where:{id},data}); },
  async removeTripAssignment(tripId:string,assignmentId:string) { return prisma.$transaction(async tx=>{await tx.$queryRaw`SELECT "id" FROM "carrier_trips" WHERE "id" = ${tripId} FOR UPDATE`;const trip=await tx.carrierTrip.findUnique({where:{id:tripId}});if(!trip||trip.actualDepartureAt)throw new TransportError("TRIP_DEPARTED","Assignments can only be removed before departure");const assignment=await tx.carrierTripCaseAssignment.findFirst({where:{id:assignmentId,tripId,removedAt:null}});if(!assignment)throw new TransportError("NOT_FOUND","Active assignment not found",404);const at=new Date();await tx.carrierTripCaseAssignment.update({where:{id:assignment.id},data:{removedAt:at}});await tx.transportLeg.updateMany({where:{carrierTripAssignmentId:assignment.id,endedAt:null},data:{endedAt:at}});return {id:assignment.id,removedAt:at};}); },
  async updateTrip(id: string, data: { destination?: string; plannedDepartureAt?: Date; estimatedArrivalAt?: Date; shipmentCaseIds?: string[]; notes?: string | null }, actorId: string) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "carrier_trips" WHERE "id" = ${id} FOR UPDATE`;
      const trip = await tx.carrierTrip.findUnique({ where: { id }, include: { carrier: true } });
      if (!trip) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (trip.actualDepartureAt && (data.destination && data.destination !== trip.destination || data.shipmentCaseIds?.length)) throw new TransportError("TRIP_DEPARTED", "Destination and manifest cannot change after departure");
      const { shipmentCaseIds, ...tripData } = data;
      const updated = await tx.carrierTrip.update({ where: { id }, data: tripData });
      if (shipmentCaseIds?.length) {
        const ids = [...new Set(shipmentCaseIds)].sort();
        const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "shipment_cases" WHERE "id" = ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;
        if (locked.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
        const cases = await tx.shipmentCase.findMany({ where: { id: { in: ids }, lifecycle: "OPEN", status: "WAITING_FOR_CARRIER" }, select: { id: true } });
        if (cases.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
        if (await tx.transportLeg.count({ where: { shipmentCaseId: { in: ids }, endedAt: null } })) throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
        const existing = await tx.carrierTripCaseAssignment.count({ where: { tripId: id, removedAt: null } });
        if (existing + cases.length > trip.carrier.capacity) throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
        await createRoadAssignmentsInTransaction(tx, id, cases, actorId);
      }
      return updated;
    });
  },
  async createTrip(data: TripInput, actorId: string) {
    return prisma.$transaction(async tx => {
      const rows = await tx.$queryRaw<{ id: string; isActive: boolean; capacity: number }[]>`
        SELECT "id", "is_active" AS "isActive", "capacity" FROM "carriers" WHERE "id" = ${data.carrierId} FOR UPDATE`;
      const carrier = rows[0];
      if (!carrier) throw new TransportError("NOT_FOUND", "Carrier not found", 404);
      if (!carrier.isActive) throw new TransportError("CARRIER_INACTIVE", "Select an active carrier");
      const ids = [...data.shipmentCaseIds].sort();
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "shipment_cases" WHERE "id" = ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;
      if (locked.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be open and waiting for a carrier");
      const cases = await tx.shipmentCase.findMany({ where: { id: { in: ids }, lifecycle: "OPEN", status: "WAITING_FOR_CARRIER" }, select: { id: true } });
      if (cases.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be open and waiting for a carrier");
      if (cases.length > carrier.capacity) throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
      const active = await tx.transportLeg.count({ where: { shipmentCaseId: { in: ids }, endedAt: null } });
      if (active) throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
      const { shipmentCaseIds, ...tripData } = data;
      void shipmentCaseIds;
      const trip = await tx.carrierTrip.create({ data: { ...tripData, identifier: await nextTransportIdentifier(tx, "carrierTrip") } });
      await createRoadAssignmentsInTransaction(tx, trip.id, cases, actorId);
      return trip;
    });
  },
  async listTrips(q:string,page:number,pageSize:number) { const where: Prisma.CarrierTripWhereInput = q ? { OR: [{ identifier: { contains: q, mode: "insensitive" } }, { destination: { contains: q, mode: "insensitive" } }, { carrier: { identifier: { contains: q, mode: "insensitive" } } }, { carrier: { registrationPlate: { contains: q, mode: "insensitive" } } }] } : {}; const [items,total]=await Promise.all([prisma.carrierTrip.findMany({where,include:{carrier:true,assignments:{where:{removedAt:null},include:{shipmentCase:{select:{id:true}}}}},orderBy:{createdAt:"desc"},skip:(page-1)*pageSize,take:pageSize}),prisma.carrierTrip.count({where})]);return list(items.map(item=>({...item,vehicleCount:item.assignments.length})),total,page,pageSize); },
  getTrip(id:string) { return prisma.carrierTrip.findUnique({where:{id},include:{carrier:true,assignments:{include:{shipmentCase:{include:{vehicle:true}}},orderBy:{assignedAt:"asc"}}}}); },
  async assignTrip(id: string, caseIds: string[], actorId: string) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "carrier_trips" WHERE "id" = ${id} FOR UPDATE`;
      const trip = await tx.carrierTrip.findUnique({ where: { id }, include: { carrier: true } });
      if (!trip) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (trip.actualDepartureAt) throw new TransportError("TRIP_DEPARTED", "Cannot assign to a departed trip");
      if (!trip.carrier.isActive) throw new TransportError("CARRIER_INACTIVE", "Carrier is inactive");
      const ids = [...new Set(caseIds)].sort();
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "shipment_cases" WHERE "id" = ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;
      if (locked.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
      const cases = await tx.shipmentCase.findMany({ where: { id: { in: ids }, lifecycle: "OPEN", status: "WAITING_FOR_CARRIER" }, select: { id: true } });
      if (cases.length !== ids.length) throw new TransportError("INELIGIBLE_CASE", "All cases must be waiting for a carrier");
      const active = await tx.transportLeg.count({ where: { shipmentCaseId: { in: ids }, endedAt: null } });
      if (active) throw new TransportError("ACTIVE_LEG", "A case already has an active transport leg");
      const existing = await tx.carrierTripCaseAssignment.count({ where: { tripId: id, removedAt: null } });
      const vehicleCount = existing + cases.length;
      if (vehicleCount > trip.carrier.capacity) throw new TransportError("CAPACITY_EXCEEDED", "Carrier capacity exceeded");
      return createRoadAssignmentsInTransaction(tx, id, cases, actorId);
    });
  },
  async updateTripDeparture(id: string, at: Date, actorId: string) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "carrier_trips" WHERE "id" = ${id} FOR UPDATE`;
      const current = await tx.carrierTrip.findUnique({ where: { id }, select: { actualDepartureAt: true, actualArrivalAt: true } });
      if (!current) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (current.actualDepartureAt || current.actualArrivalAt) throw new TransportError("ALREADY_DEPARTED", "Trip departure is already recorded");
      const assignments = await tx.carrierTripCaseAssignment.findMany({ where: { tripId: id, removedAt: null }, select: { shipmentCaseId: true } });
      if (!assignments.length) throw new TransportError("EMPTY_MANIFEST", "Cannot depart with an empty manifest");
      const trip = await tx.carrierTrip.update({ where: { id }, data: { actualDepartureAt: at } });
      await transitionBatchInTransaction(tx, assignments.map(a => a.shipmentCaseId), "IN_TRANSIT_TO_DESTINATION", actorId, "Carrier trip departure");
      return trip;
    });
  },
  async confirmTripArrival(id: string, at: Date, parkingLocation: string | null, actorId: string) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "carrier_trips" WHERE "id" = ${id} FOR UPDATE`;
      const current = await tx.carrierTrip.findUnique({ where: { id }, select: { actualDepartureAt: true, actualArrivalAt: true } });
      if (!current) throw new TransportError("NOT_FOUND", "Trip not found", 404);
      if (!current.actualDepartureAt || current.actualArrivalAt) throw new TransportError("INVALID_ARRIVAL", "Record departure first; arrival can only be confirmed once");
      if (at < current.actualDepartureAt) throw new TransportError("INVALID_ARRIVAL", "Arrival cannot precede departure");
      const assignments = await tx.carrierTripCaseAssignment.findMany({ where: { tripId: id, removedAt: null }, select: { id: true, shipmentCaseId: true } });
      if (!assignments.length) throw new TransportError("INVALID_TRANSITION", "Every assigned case must be in transit before arrival");
      const trip = await tx.carrierTrip.update({ where: { id }, data: { actualArrivalAt: at, parkingLocation } });
      await transitionBatchInTransaction(tx, assignments.map(a => a.shipmentCaseId), "ARRIVED_BEHIND_FENCE", actorId, "Confirmed behind-fence arrival");
      if (parkingLocation) await tx.shipmentParkingHistory.createMany({ data: assignments.map(a => ({ shipmentCaseId: a.shipmentCaseId, newValue: parkingLocation, actorId, reason: "Recorded at behind-fence arrival" })) });
      await tx.transportLeg.updateMany({ where: { carrierTripAssignmentId: { in: assignments.map(a => a.id) }, endedAt: null }, data: { endedAt: new Date() } });
      return trip;
    });
  },
};
