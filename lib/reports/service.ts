import "server-only";

import { ShipmentStatus } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { dateOnlyToDate, tehranDateBounds, tehranDateTimeRange } from "@/lib/date-only";
import type { Prisma } from "@/generated/prisma/client";

import { isArrivalOverdue, stageObservations, summarizeStages, windowStageObservations } from "./analytics";

import type { ReportQuery } from "./validation";



const statusValues = Object.values(ShipmentStatus);

const dueDays: Record<string, number> = { WAITING_FOR_CARRIER: 3, ARRIVED_BEHIND_FENCE: 7 };



function caseWhere(filters: ReportQuery): Prisma.ShipmentCaseWhereInput {

  return {

    ...(filters.shipmentCaseId ? { identifier: { contains: filters.shipmentCaseId, mode: "insensitive" } } : {}),

    ...(filters.status ? { status: filters.status as ShipmentStatus } : {}),

    ...(filters.lifecycle ? { lifecycle: filters.lifecycle } : {}),

    ...(filters.customerId ? { vehicle: { customerRelationships: { some: { customer: { identifier: filters.customerId }, endedAt: null } } } } : {}),

    ...(filters.voyageId ? { seaAssignments: { some: { removedAt: null, voyage: { identifier: { contains: filters.voyageId, mode: "insensitive" } } } } } : {}),

    ...(filters.carrierId ? { roadAssignments: { some: { removedAt: null, trip: { carrier: { identifier: { contains: filters.carrierId, mode: "insensitive" } } } } } } : {}),

    ...(filters.destination ? { OR: [

      { seaAssignments: { some: { removedAt: null, voyage: { destinationPort: filters.destination } } } },

      { roadAssignments: { some: { removedAt: null, trip: { destination: filters.destination } } } },

    ] } : {}),

    ...(filters.from || filters.to ? filters.report === "overview" ? { createdAt: tehranDateTimeRange(filters.from, filters.to) } : { statusHistory: { some: { occurredAt: tehranDateTimeRange(filters.from, filters.to) } } } : {}),

  };

}



function pageInfo(total: number, page: number, pageSize: number) {

  const totalPages = Math.ceil(total / pageSize);

  return { page, pageSize, total, totalPages, hasMore: page < totalPages, nextPage: page < totalPages ? page + 1 : null };

}



export function appendAlertRows<T>(pageRows: T[], alerts: T[], totalBefore: number, pageStart: number, pageEnd: number) {

  alerts.forEach((alert, index) => {

    const rowIndex = totalBefore + index;

    if (rowIndex >= pageStart && rowIndex < pageEnd) pageRows.push(alert);

  });

  return totalBefore + alerts.length;

}



export const reportsService = {

  async getShipments(filters: ReportQuery) {
    const where = caseWhere(filters);
    const [total, items] = await Promise.all([
      prisma.shipmentCase.count({ where }),
      prisma.shipmentCase.findMany({ where, select: { id: true, identifier: true, status: true, lifecycle: true, estimatedArrivalAt: true, createdAt: true, updatedAt: true, vehicle: { select: { identifier: true, vin: true, manufacturer: true, model: true } } }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (filters.page - 1) * filters.pageSize, take: filters.pageSize }),
    ]);
    return { items, pagination: pageInfo(total, filters.page, filters.pageSize) };
  },

  async getOverview(filters: ReportQuery, now = new Date()) {

    const currentFilters = filters.report === "overview" ? { ...filters, report: "overview" as const } : filters;

    const base = caseWhere(currentFilters);

    const openWhere = { ...base, lifecycle: "OPEN" as const, ...(currentFilters.lifecycle === "CLOSED" ? { AND: [{ lifecycle: "CLOSED" as const }] } : {}) };

    const closedWhere = { ...base, lifecycle: "CLOSED" as const, ...(currentFilters.lifecycle === "OPEN" ? { AND: [{ lifecycle: "OPEN" as const }] } : {}) };

    const distributionWhere = openWhere;

    const [vehicleCount, caseCount, openCount, closedCount, statusGroups, recentClosedCount] = await Promise.all([

      prisma.vehicle.count({ where: (filters.from || filters.to) ? { createdAt: tehranDateTimeRange(filters.from, filters.to) } : {} }),

      prisma.shipmentCase.count({ where: base }),

      prisma.shipmentCase.count({ where: { ...base, lifecycle: "OPEN" } }),

      prisma.shipmentCase.count({ where: closedWhere }),

      prisma.shipmentCase.groupBy({ by: ["status"], where: distributionWhere, _count: { _all: true } }),

      prisma.shipmentCase.count({ where: { ...closedWhere, closedAt: { gte: new Date(now.getTime() - 30 * 86400_000), lte: now } } }),

    ]);

    const arrivalBase = caseWhere({ ...currentFilters, destination: undefined, carrierId: undefined, voyageId: undefined });

    const matchingStageAssignments = [

      ...(!filters.carrierId ? [{ status: "AT_SEA" as const, seaAssignments: { some: { removedAt: null, ...(filters.voyageId ? { voyage: { identifier: { contains: filters.voyageId, mode: "insensitive" as const } } } : {}), ...(filters.destination ? { voyage: { destinationPort: filters.destination } } : {}) } } }] : []),

      ...(!filters.voyageId ? [{ status: "IN_TRANSIT_TO_DESTINATION" as const, roadAssignments: { some: { removedAt: null, trip: { ...(filters.carrierId ? { carrier: { identifier: { contains: filters.carrierId, mode: "insensitive" as const } } } : {}), ...(filters.destination ? { destination: filters.destination } : {}) } } } }] : []),

    ];

    const overdueWhere: Prisma.ShipmentCaseWhereInput = { ...arrivalBase, lifecycle: "OPEN", AND: [

      { status: { in: ["AT_SEA", "IN_TRANSIT_TO_DESTINATION"] as ShipmentStatus[] } },

      ...(filters.status ? [{ status: filters.status as ShipmentStatus }] : []),

      ...(filters.lifecycle === "CLOSED" ? [{ lifecycle: "CLOSED" as const }] : []),

      ...((filters.destination || filters.carrierId || filters.voyageId) ? [{ OR: matchingStageAssignments }] : []),

    ], OR: [

      { AND: [{ status: "AT_SEA" }, { OR: [{ estimatedArrivalAt: { lte: now } }, { seaAssignments: { some: { removedAt: null, voyage: { estimatedArrivalAt: { lte: now } } } } }] }] },

      { AND: [{ status: "IN_TRANSIT_TO_DESTINATION" }, { OR: [{ estimatedArrivalAt: { lte: now } }, { roadAssignments: { some: { removedAt: null, trip: { estimatedArrivalAt: { lte: now } } } } }] }] },

    ] };

    const selectArrivalCandidates = { id: true, status: true, estimatedArrivalAt: true, seaAssignments: { where: { removedAt: null }, orderBy: { assignedAt: "desc" as const }, take: 1, select: { voyage: { select: { estimatedArrivalAt: true, actualArrivalAt: true } } } }, roadAssignments: { where: { removedAt: null }, orderBy: { assignedAt: "desc" as const }, take: 1, select: { trip: { select: { estimatedArrivalAt: true, actualArrivalAt: true } } } } } satisfies Prisma.ShipmentCaseSelect;

    const overdue: Array<Record<string, unknown>> = [];

    let overdueCount = 0;

    let scanCursor: string | undefined;

    let lastPageCursor: string | null = null;

    let hasMore = false;

    // Stream candidates in bounded batches: the dashboard count is global, while

    // only the requested display page is retained in memory.

    while (true) {

      const batch = await prisma.shipmentCase.findMany({ where: overdueWhere, select: selectArrivalCandidates, orderBy: { id: "asc" }, take: 100, ...(scanCursor ? { cursor: { id: scanCursor }, skip: 1 } : {}) });

      if (!batch.length) break;

      for (const item of batch) {

      const sea = item.seaAssignments[0]?.voyage;

      const land = item.roadAssignments[0]?.trip;

      const useLand = item.status === "IN_TRANSIT_TO_DESTINATION";

      const applicable = useLand ? land : sea;

      const eta = applicable?.estimatedArrivalAt ?? item.estimatedArrivalAt ?? null;

      const arrival = applicable?.actualArrivalAt ?? null;

      if (!isArrivalOverdue(eta, arrival, now)) continue;

      overdueCount++;

      if (filters.cursor && item.id <= filters.cursor) continue;

      if (overdue.length < filters.pageSize) {

        overdue.push({ shipmentCaseId: item.id, label: "Arrival not confirmed after ETA", status: item.status, eta, arrivalConfirmedAt: arrival });

        lastPageCursor = item.id;

      } else hasMore = true;

      }

      scanCursor = batch.at(-1)!.id;

      if (batch.length < 100) break;

    }

    const overdueHasMore = hasMore;

    const distribution = statusValues.map(status => {

      const count = statusGroups.find(group => group.status === status)?._count._all ?? 0;

      return { status, caseCount: count, percentage: openCount ? count * 100 / openCount : 0 };

    }).filter(item => item.caseCount > 0);

    const statusCounts = Object.fromEntries(distribution.map(item => [`${item.status}CaseCount`, item.caseCount]));

    return { evaluatedAt: now.toISOString(), units: { vehicleCount: "vehicles", caseCount: "cases" }, metrics: { vehicleCount, caseCount, openCaseCount: openCount, closedCaseCount: closedCount, recentlyClosedCaseCount: recentClosedCount, ...statusCounts }, distribution, overdueCount, overdue, overduePagination: { pageSize: filters.pageSize, nextCursor: overdueHasMore ? lastPageCursor : null, hasMore: overdueHasMore } };

  },



  async getDelays(filters: ReportQuery, now = new Date()) {

    const delayStatuses = ["WAITING_FOR_CARRIER", "ARRIVED_BEHIND_FENCE", "IN_TRANSIT_TO_DESTINATION", "AT_SEA", "IN_CLEARANCE"] as ShipmentStatus[];

    if (filters.lifecycle === "CLOSED" || (filters.status && !delayStatuses.includes(filters.status as ShipmentStatus))) return { items: [], pagination: pageInfo(0, filters.page, filters.pageSize), paginationUnit: "alerts" };

    const base = caseWhere(filters);

    const where = { ...base, lifecycle: "OPEN" as const, status: filters.status ? filters.status as ShipmentStatus : { in: delayStatuses } };

    const include = { vehicle: { select: { identifier: true, vin: true, manufacturer: true, model: true } }, statusHistory: { where: { toStatus: { in: delayStatuses } }, orderBy: { occurredAt: "desc" as const }, take: 1, include: { actor: { select: { fullName: true } } } }, clearanceProcess: { include: { assignedEmployee: { select: { fullName: true } }, steps: { select: { isRequired: true, completedAt: true } } } }, seaAssignments: { where: { removedAt: null }, orderBy: { assignedAt: "desc" as const }, take: 1, include: { voyage: true } }, roadAssignments: { where: { removedAt: null }, orderBy: { assignedAt: "desc" as const }, take: 1, include: { trip: { include: { carrier: true } } } } };

    const rows: Record<string, unknown>[] = [];

    const pageStart = (filters.page - 1) * filters.pageSize;

    const pageEnd = pageStart + filters.pageSize;

    let totalAlerts = 0;

    let cursor: string | undefined;

    while (true) {

      const cases = await prisma.shipmentCase.findMany({ where, include, orderBy: { id: "asc" }, take: 100, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });

      if (!cases.length) break;

      for (const item of cases) {

      const alerts = (() => {

      const last = item.statusHistory.find(event => event.toStatus === item.status);

      const alerts: Record<string, unknown>[] = [];

      const stageThreshold = dueDays[item.status];

      if (stageThreshold && last && now.getTime() - last.occurredAt.getTime() >= stageThreshold * 86400_000) alerts.push({ type: "stage-delay", shipmentCaseId: item.id, status: item.status, durationMs: now.getTime() - last.occurredAt.getTime(), thresholdDays: stageThreshold, transitionActor: last.actor.fullName });

      if (item.status === "IN_TRANSIT_TO_DESTINATION" || item.status === "AT_SEA") {

        const landStage = item.status === "IN_TRANSIT_TO_DESTINATION";

        const assignment = landStage ? item.roadAssignments[0]?.trip : item.seaAssignments[0]?.voyage;

        const eta = assignment?.estimatedArrivalAt ?? item.estimatedArrivalAt ?? null;

        const arrival = assignment?.actualArrivalAt ?? null;

        if (isArrivalOverdue(eta, arrival, now)) alerts.push({ type: "arrival-unconfirmed", shipmentCaseId: item.id, label: "Arrival not confirmed after ETA", eta, arrivalConfirmedAt: arrival });

      }

      if (item.status === "IN_CLEARANCE" && item.clearanceResponsibility === "COMPANY") {

        const process = item.clearanceProcess;

        if (process && now.getTime() - process.startedAt.getTime() >= 14 * 86400_000) alerts.push({ type: "clearance-delay", shipmentCaseId: item.id, durationMs: now.getTime() - process.startedAt.getTime(), thresholdDays: 14, assignedEmployee: process.assignedEmployee?.fullName ?? null, requiredSteps: process.steps.filter(step => step.isRequired).length, completedRequiredSteps: process.steps.filter(step => step.isRequired && step.completedAt).length });

      }

      if (item.status === "IN_CLEARANCE" && item.clearanceResponsibility === "COMPANY" && !item.clearanceProcess) {

        alerts.push({ type: "clearance-duration-unavailable", shipmentCaseId: item.id, durationMs: null, thresholdDays: 14 });

      }

      return alerts.map(alert => ({ ...alert, vehicle: item.vehicle, status: item.status }));

      })();

      totalAlerts = appendAlertRows(rows, alerts, totalAlerts, pageStart, pageEnd);
      }

      cursor = cases.at(-1)!.id;

      if (cases.length < 100) break;

    }

    return { items: rows, pagination: pageInfo(totalAlerts, filters.page, filters.pageSize), paginationUnit: "alerts" };

  },



  async getStages(filters: ReportQuery, now = new Date()) {

    const to = filters.to ? tehranDateBounds(undefined, filters.to).toExclusive! : now;

    const from = filters.from ? tehranDateBounds(filters.from).from! : new Date(to.getTime() - filters.windowDays * 86400_000);

    const stageFilters = { ...filters, from: undefined, to: undefined };

    const where = caseWhere(stageFilters);

    const relevantCases = { ...where, statusHistory: { some: { occurredAt: { lt: to } } } };

    const total = await prisma.shipmentCase.count({ where: relevantCases });

    const readCases = async (cursor?: string) => prisma.shipmentCase.findMany({ where: relevantCases, select: { id: true, status: true, statusHistory: { where: { occurredAt: { lt: to } }, orderBy: { occurredAt: "asc" } } }, orderBy: { id: "asc" }, take: 100, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });

    const pageCases = await prisma.shipmentCase.findMany({ where: relevantCases, select: { id: true, status: true, statusHistory: { where: { occurredAt: { lt: to } }, orderBy: { occurredAt: "asc" } } }, orderBy: { id: "asc" }, take: filters.pageSize, ...(filters.stageCursor ? { cursor: { id: filters.stageCursor }, skip: 1 } : {}) });

    const pageItems = pageCases.flatMap(item => windowStageObservations(item.statusHistory, item.status, from, to));

    const hasMore = pageCases.length === filters.pageSize;

    const lastId = pageCases.at(-1)?.id;

    const allObservations: ReturnType<typeof stageObservations> = [];

    let scanCursor: string | undefined;

    while (true) {

      const batch = await readCases(scanCursor);

      if (!batch.length) break;

      allObservations.push(...batch.flatMap(item => windowStageObservations(item.statusHistory, item.status, from, to)));

      scanCursor = batch.at(-1)!.id;

      if (batch.length < 100) break;

    }

    const summaries = summarizeStages(allObservations);

    return { window: { from: from.toISOString(), to: to.toISOString(), defaultDays: 30, maxDays: 365 }, summaries, items: pageItems, observationCount: allObservations.length, pagination: { pageSize: filters.pageSize, total, hasMore, nextCursor: hasMore ? lastId : null } };

  },



  async getSea(filters: ReportQuery) {

    const milestone = { ...(filters.from ? { gte: dateOnlyToDate(filters.from) } : {}), ...(filters.to ? { lte: dateOnlyToDate(filters.to) } : {}) };

    const where = { ...(filters.voyageId ? { identifier: { contains: filters.voyageId, mode: "insensitive" as const } } : {}), ...(filters.destination ? { destinationPort: filters.destination } : {}), ...((filters.from || filters.to) ? { OR: [{ actualDepartureAt: milestone }, { actualArrivalAt: milestone }, { AND: [{ actualDepartureAt: null }, { actualArrivalAt: null }, { estimatedDepartureAt: milestone }] }] } : {}), assignments: { some: { removedAt: null, shipmentCase: { ...(filters.status ? { status: filters.status as ShipmentStatus } : {}), ...(filters.lifecycle ? { lifecycle: filters.lifecycle } : {}), ...(filters.customerId ? { vehicle: { customerRelationships: { some: { customer: { identifier: filters.customerId }, endedAt: null } } } } : {}) } } } };

    const [total, items] = await Promise.all([prisma.seaVoyage.count({ where }), prisma.seaVoyage.findMany({ where, include: { assignments: { where: { removedAt: null }, include: { shipmentCase: { select: { id: true, identifier: true, status: true, lifecycle: true, vehicle: { select: { identifier: true, vin: true } } } } } } }, orderBy: { estimatedDepartureAt: "desc" }, skip: (filters.page - 1) * filters.pageSize, take: filters.pageSize })]);

    return { items: items.map(item => ({ ...item, vehicleCount: item.assignments.length })), pagination: pageInfo(total, filters.page, filters.pageSize) };

  },



  async getLand(filters: ReportQuery) {

    const milestone = { ...(filters.from ? { gte: dateOnlyToDate(filters.from) } : {}), ...(filters.to ? { lte: dateOnlyToDate(filters.to) } : {}) };

    const where = { ...(filters.destination ? { destination: filters.destination } : {}), ...(filters.carrierId ? { carrier: { identifier: { contains: filters.carrierId, mode: "insensitive" as const } } } : {}), ...((filters.from || filters.to) ? { OR: [{ actualDepartureAt: milestone }, { actualArrivalAt: milestone }, { AND: [{ actualDepartureAt: null }, { actualArrivalAt: null }, { plannedDepartureAt: milestone }] }] } : {}), assignments: { some: { removedAt: null, shipmentCase: { ...(filters.status ? { status: filters.status as ShipmentStatus } : {}), ...(filters.lifecycle ? { lifecycle: filters.lifecycle } : {}), ...(filters.customerId ? { vehicle: { customerRelationships: { some: { customer: { identifier: filters.customerId }, endedAt: null } } } } : {}) } } } };

    const [total, items] = await Promise.all([prisma.carrierTrip.count({ where }), prisma.carrierTrip.findMany({ where, include: { carrier: true, assignments: { where: { removedAt: null }, include: { shipmentCase: { select: { id: true, identifier: true, status: true, lifecycle: true, vehicle: { select: { identifier: true, vin: true } } } } } } }, orderBy: { plannedDepartureAt: "desc" }, skip: (filters.page - 1) * filters.pageSize, take: filters.pageSize })]);

    return { items: items.map(item => ({ ...item, vehicleCount: item.assignments.length })), pagination: pageInfo(total, filters.page, filters.pageSize) };

  },



  async getClearance(filters: ReportQuery) {

    const clearanceWhere = { ...(filters.lifecycle ? { lifecycle: filters.lifecycle } : {}), ...(filters.customerId ? { vehicle: { customerRelationships: { some: { customer: { identifier: filters.customerId }, endedAt: null } } } } : {}), status: { in: filters.status ? [filters.status as ShipmentStatus] : ["ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"] as ShipmentStatus[] }, ...((filters.from || filters.to) ? { clearanceProcess: { is: { startedAt: tehranDateTimeRange(filters.from, filters.to) } } } : {}) };

    const [total, items] = await Promise.all([prisma.shipmentCase.count({ where: clearanceWhere }), prisma.shipmentCase.findMany({ where: clearanceWhere, include: { vehicle: { select: { identifier: true, vin: true, manufacturer: true, model: true } }, clearanceProcess: { include: { assignedEmployee: { select: { fullName: true } }, steps: { where: { isRequired: true }, orderBy: { sortOrder: "asc" } } } }, handovers: { select: { handedOverAt: true } } }, orderBy: { updatedAt: "desc" }, skip: (filters.page - 1) * filters.pageSize, take: filters.pageSize })]);

    return { items: items.map(item => ({ ...item, clearance: item.clearanceResponsibility === "COMPANY" ? item.clearanceProcess : null, customerResponsibility: item.clearanceResponsibility === "CUSTOMER" })), pagination: pageInfo(total, filters.page, filters.pageSize) };

  },

};
