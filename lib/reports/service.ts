import "server-only";
import { query } from "@/lib/db";
import { tehranDateBounds, tehranDateTimeRange } from "@/lib/date-only";
import {
  isArrivalOverdue,
  summarizeStages,
  windowStageObservations,
  type StageObservation,
  type Transition,
} from "./analytics";
import type { ReportQuery } from "./validation";

const dueDays: Record<string, number> = { READY_FOR_LOADING_AT_LENGEH: 3, WAITING_FOR_CARRIER: 3, ARRIVED_BEHIND_FENCE: 7 };
const pageInfo = (total: number, page: number, pageSize: number) => {
  const totalPages = Math.ceil(total / pageSize);
  return {
    page,
    pageSize,
    total,
    totalPages,
    hasMore: page < totalPages,
    nextPage: page < totalPages ? page + 1 : null,
  };
};
export function appendAlertRows<T>(
  pageRows: T[],
  alerts: T[],
  totalBefore: number,
  pageStart: number,
  pageEnd: number,
) {
  alerts.forEach((alert, index) => {
    const i = totalBefore + index;
    if (i >= pageStart && i < pageEnd) pageRows.push(alert);
  });
  return totalBefore + alerts.length;
}

function caseWhere(filters: ReportQuery, values: unknown[] = []) {
  const clauses: string[] = [];
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.shipmentCaseId)
    clauses.push(`s.identifier ILIKE ${bind(`%${filters.shipmentCaseId}%`)}`);
  if (filters.q) clauses.push(`(s.identifier ILIKE ${bind(`%${filters.q}%`)} OR COALESCE((SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'') ILIKE ${bind(`%${filters.q}%`)} OR COALESCE((SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'') ILIKE ${bind(`%${filters.q}%`)})`);
  if (filters.vesselName) clauses.push(`(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1)=${bind(filters.vesselName)}`);
  if (filters.partNumber) clauses.push(`(SELECT vs.part_number FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1)=${bind(filters.partNumber)}::bigint`);
  if (filters.status) clauses.push(`s.status=${bind(filters.status)}`);
  if (filters.lifecycle) clauses.push(`s.lifecycle=${bind(filters.lifecycle)}`);
  if (filters.customerId)
    clauses.push(
      `EXISTS (SELECT 1 FROM vehicle_customer_relationships r JOIN customers c ON c.id=r.customer_id WHERE r.vehicle_id=s.vehicle_id AND r.ended_at IS NULL AND c.identifier=${bind(filters.customerId)})`,
    );
  if (filters.voyageId)
    clauses.push(
      `EXISTS (SELECT 1 FROM sea_voyage_case_assignments a JOIN sea_voyages v ON v.id=a.voyage_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL AND v.identifier ILIKE ${bind(`%${filters.voyageId}%`)})`,
    );
  if (filters.carrierId)
    clauses.push(
      `EXISTS (SELECT 1 FROM carrier_trip_case_assignments a JOIN carrier_trips t ON t.id=a.trip_id JOIN carriers c ON c.id=t.carrier_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL AND c.identifier ILIKE ${bind(`%${filters.carrierId}%`)})`,
    );
  if (filters.destination) {
    const param = bind(filters.destination);
    clauses.push(
      `(EXISTS (SELECT 1 FROM sea_voyage_case_assignments a JOIN sea_voyages v ON v.id=a.voyage_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL AND v.destination_port=${param}) OR EXISTS (SELECT 1 FROM carrier_trip_case_assignments a JOIN carrier_trips t ON t.id=a.trip_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL AND t.destination=${param}))`,
    );
  }
  if (filters.from || filters.to) {
    const range = tehranDateTimeRange(filters.from, filters.to);
    const from = range.gte ? bind(range.gte) : null;
    const to = range.lt ? bind(range.lt) : null;
    const expression = (col: string) =>
      `${from ? `${col} >= ${from}` : "true"} AND ${to ? `${col} < ${to}` : "true"}`;
    clauses.push(
      filters.report === "overview"
        ? `(${expression("s.created_at")})`
        : `EXISTS (SELECT 1 FROM shipment_status_history h WHERE h.shipment_case_id=s.id AND ${expression("h.occurred_at")})`,
    );
  }
  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
}

const vehicleJson = `jsonb_build_object('identifier',v.identifier,'vin',v.vin,'manufacturer',v.manufacturer,'model',v.model,'vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1))`;
const caseJson = `jsonb_build_object('id',s.id,'identifier',s.identifier,'status',s.status,'lifecycle',s.lifecycle,'vesselName',(SELECT vs.vessel_name FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'partNumber',(SELECT vs.part_number::text FROM vessel_shipment_case_assignments va JOIN vessel_shipments vs ON vs.id=va.vessel_shipment_id WHERE va.shipment_case_id=s.id ORDER BY va.assigned_at DESC,va.id DESC LIMIT 1),'vehicle',${vehicleJson})`;
const camelize = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(camelize)
    : value && typeof value === "object" && !(value instanceof Date)
      ? Object.fromEntries(
          Object.entries(value).map(([key, child]) => [
            key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase()),
            camelize(child),
          ]),
        )
      : value;
const withoutTotal = <T extends { total?: unknown }>(row: T) => {
  const copy = { ...row };
  delete copy.total;
  return copy;
};

export const reportsService = {
  async getShipments(filters: ReportQuery) {
    const values: unknown[] = [];
    const where = caseWhere(filters, values);
    const page = values.length + 1;
    values.push(filters.pageSize, (filters.page - 1) * filters.pageSize);
    const rows = await query(
      `SELECT s.id,s.identifier,s.status,s.lifecycle,s.estimated_arrival_at AS "estimatedArrivalAt",s.created_at AS "createdAt",s.updated_at AS "updatedAt",${vehicleJson} AS vehicle,count(*) OVER()::int AS total FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id ${where} ORDER BY s.updated_at DESC,s.id ASC LIMIT $${page} OFFSET $${page + 1}`,
      values,
    );
    const total = rows.rows.length ? Number(rows.rows[0].total) : await this.countCases(filters);
    return {
      items: rows.rows.map(withoutTotal),
      pagination: pageInfo(total, filters.page, filters.pageSize),
    };
  },
  async countCases(filters: ReportQuery, extra = "", extraValues: unknown[] = []) {
    const values: unknown[] = [];
    const where = caseWhere(filters, values);
    const merged = [...values, ...extraValues];
    const result = await query<{ total: string }>(
      `SELECT count(*)::text AS total FROM shipment_cases s ${where ? `${where} AND ${extra}` : extra ? `WHERE ${extra}` : ""}`,
      merged,
    );
    return Number(result.rows[0]?.total ?? 0);
  },
  async getOverview(filters: ReportQuery, now = new Date()) {
    const current =
      filters.report === "overview"
        ? { ...filters, destination: undefined, carrierId: undefined, voyageId: undefined }
        : filters;
    const baseValues: unknown[] = [];
    const base = caseWhere(current, baseValues);
    const count = async (extra: string, extraValues: unknown[] = []) =>
      (
        await query<{ count: string }>(
          `SELECT count(*)::text AS count FROM shipment_cases s ${base ? `${base} AND ${extra}` : extra ? `WHERE ${extra}` : ""}`,
          [...baseValues, ...extraValues],
        )
      ).rows[0]?.count ?? "0";
    const vehicleRange =
      filters.from || filters.to ? tehranDateTimeRange(filters.from, filters.to) : null;
    const vehicleVals: unknown[] = [];
    const vClauses: string[] = [];
    if (vehicleRange?.gte) {
      vehicleVals.push(vehicleRange.gte);
      vClauses.push(`created_at >= $${vehicleVals.length}`);
    }
    if (vehicleRange?.lt) {
      vehicleVals.push(vehicleRange.lt);
      vClauses.push(`created_at < $${vehicleVals.length}`);
    }
    const [vehicleCount, caseCount, openCount, closedCount, recentClosedCount, groups] =
      await Promise.all([
        query<{ count: string }>(
          `SELECT count(*)::text count FROM vehicles ${vClauses.length ? `WHERE ${vClauses.join(" AND ")}` : ""}`,
          vehicleVals,
        ),
        count(""),
        count("s.lifecycle='OPEN'"),
        count(current.lifecycle === "OPEN" ? "s.lifecycle='CLOSED'" : "s.lifecycle='CLOSED'"),
        count(
          `s.lifecycle='CLOSED' AND s.closed_at >= $${baseValues.length + 1} AND s.closed_at <= $${baseValues.length + 2}`,
          [new Date(now.getTime() - 30 * 86400_000), now],
        ),
        query<{ status: string; count: string }>(
          `SELECT s.status,count(*)::text AS count FROM shipment_cases s ${base ? `${base} AND s.lifecycle='OPEN'` : `WHERE s.lifecycle='OPEN'`} GROUP BY s.status`,
          baseValues,
        ),
      ]);
    const distribution = groups.rows.map((g) => ({
      status: g.status,
      caseCount: Number(g.count),
      percentage: Number(openCount) ? (Number(g.count) * 100) / Number(openCount) : 0,
    }));
    const overdueRows = await query<{ id: string; status: string; eta: Date | null }>(
      `SELECT s.id,s.status,s.estimated_arrival_at AS eta FROM shipment_cases s ${base ? `${base} AND` : `WHERE`} s.lifecycle='OPEN' AND s.status IN ('AT_SEA','IN_TRANSIT_TO_DESTINATION') AND s.estimated_arrival_at < $${baseValues.length + 1} ORDER BY s.id`,
      [...baseValues, now],
    );
    const overdue = overdueRows.rows
      .filter((r) => isArrivalOverdue(r.eta, null, now))
      .filter((r) => !filters.cursor || r.id > filters.cursor)
      .slice(0, filters.pageSize)
      .map((r) => ({
        shipmentCaseId: r.id,
        label: "Arrival not confirmed after ETA",
        status: r.status,
        eta: r.eta,
        arrivalConfirmedAt: null,
      }));
    const hasMore =
      overdueRows.rows
        .filter((r) => isArrivalOverdue(r.eta, null, now))
        .filter((r) => !filters.cursor || r.id > filters.cursor).length > filters.pageSize;
    const statusCounts = Object.fromEntries(
      distribution.map((x) => [`${x.status}CaseCount`, x.caseCount]),
    );
    return {
      evaluatedAt: now.toISOString(),
      units: { vehicleCount: "vehicles", caseCount: "cases" },
      metrics: {
        vehicleCount: Number(vehicleCount.rows[0]?.count ?? 0),
        caseCount: Number(caseCount),
        openCaseCount: Number(openCount),
        closedCaseCount: Number(closedCount),
        recentlyClosedCaseCount: Number(recentClosedCount),
        ...statusCounts,
      },
      distribution,
      overdueCount: overdueRows.rows.filter((r) => isArrivalOverdue(r.eta, null, now)).length,
      overdue,
      overduePagination: {
        pageSize: filters.pageSize,
        nextCursor: hasMore ? (overdue.at(-1)?.shipmentCaseId ?? null) : null,
        hasMore,
      },
    };
  },
  async getDelays(filters: ReportQuery, now = new Date()) {
    const delayStatuses = [
      "READY_FOR_LOADING_AT_LENGEH",
      "WAITING_FOR_CARRIER",
      "ARRIVED_BEHIND_FENCE",
      "IN_TRANSIT_TO_DESTINATION",
      "AT_SEA",
      "IN_CLEARANCE",
    ];
    if (
      filters.lifecycle === "CLOSED" ||
      (filters.status && !delayStatuses.includes(filters.status))
    )
      return {
        items: [],
        pagination: pageInfo(0, filters.page, filters.pageSize),
        paginationUnit: "alerts",
      };
    const values: unknown[] = [];
    const base = caseWhere(filters, values);
    const rows = await query(
      `SELECT s.id,s.status,s.clearance_responsibility AS "clearanceResponsibility",s.estimated_arrival_at AS "estimatedArrivalAt",${vehicleJson} AS vehicle,
      (SELECT jsonb_build_object('occurredAt',h.occurred_at,'actor',jsonb_build_object('fullName',e.full_name)) FROM shipment_status_history h JOIN employees e ON e.id=h.actor_id WHERE h.shipment_case_id=s.id AND h.to_status=s.status ORDER BY h.occurred_at DESC LIMIT 1) AS last_history,
      (SELECT jsonb_build_object('startedAt',p.started_at,'assignedEmployee',CASE WHEN e.id IS NULL THEN NULL ELSE jsonb_build_object('fullName',e.full_name) END,'steps',COALESCE((SELECT jsonb_agg(jsonb_build_object('isRequired',sp.is_required,'completedAt',sp.completed_at)) FROM clearance_step_progress sp WHERE sp.clearance_process_id=p.id),'[]'::jsonb)) FROM clearance_processes p LEFT JOIN employees e ON e.id=p.assigned_employee_id WHERE p.shipment_case_id=s.id) AS clearance,
      (SELECT jsonb_build_object('estimatedArrivalAt',v.estimated_arrival_at,'actualArrivalAt',v.actual_arrival_at) FROM sea_voyage_case_assignments a JOIN sea_voyages v ON v.id=a.voyage_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL ORDER BY a.assigned_at DESC LIMIT 1) AS sea,
      (SELECT jsonb_build_object('estimatedArrivalAt',t.estimated_arrival_at,'actualArrivalAt',t.actual_arrival_at,'carrier',jsonb_build_object('driverName',c.driver_name)) FROM carrier_trip_case_assignments a JOIN carrier_trips t ON t.id=a.trip_id JOIN carriers c ON c.id=t.carrier_id WHERE a.shipment_case_id=s.id AND a.removed_at IS NULL ORDER BY a.assigned_at DESC LIMIT 1) AS land
      FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id ${base ? `${base} AND` : `WHERE`} s.lifecycle='OPEN' AND s.status=ANY($${values.push(filters.status ? [filters.status] : delayStatuses)}::"ShipmentStatus"[]) ORDER BY s.id`,
      values,
    );
    const alerts: Record<string, unknown>[] = [];
    for (const row of rows.rows) {
      const last = row.last_history as { occurredAt: Date; actor: { fullName: string } } | null;
      const stage = dueDays[row.status as string];
      if (stage && last && now.getTime() - new Date(last.occurredAt).getTime() >= stage * 86400000)
        alerts.push({
          type: "stage-delay",
          shipmentCaseId: row.id,
          status: row.status,
          durationMs: now.getTime() - new Date(last.occurredAt).getTime(),
          thresholdDays: stage,
          transitionActor: last.actor.fullName,
          vehicle: row.vehicle,
        });
      if (row.status === "IN_TRANSIT_TO_DESTINATION" || row.status === "AT_SEA") {
        const assignment = (row.status === "IN_TRANSIT_TO_DESTINATION" ? row.land : row.sea) as {
          estimatedArrivalAt: Date | null;
          actualArrivalAt: Date | null;
        } | null;
        const eta = assignment?.estimatedArrivalAt ?? row.estimatedArrivalAt ?? null;
        if (isArrivalOverdue(eta, assignment?.actualArrivalAt ?? null, now))
          alerts.push({
            type: "arrival-unconfirmed",
            shipmentCaseId: row.id,
            label: "Arrival not confirmed after ETA",
            eta,
            arrivalConfirmedAt: assignment?.actualArrivalAt ?? null,
            vehicle: row.vehicle,
            status: row.status,
          });
      }
      if (row.status === "IN_CLEARANCE" && row.clearanceResponsibility === "COMPANY") {
        const process = row.clearance as {
          startedAt: Date;
          assignedEmployee: { fullName: string } | null;
          steps: Array<{ isRequired: boolean; completedAt: Date | null }>;
        } | null;
        if (process && now.getTime() - new Date(process.startedAt).getTime() >= 14 * 86400000) {
          const required = process.steps.filter((s) => s.isRequired);
          alerts.push({
            type: "clearance-delay",
            shipmentCaseId: row.id,
            durationMs: now.getTime() - new Date(process.startedAt).getTime(),
            thresholdDays: 14,
            assignedEmployee: process.assignedEmployee?.fullName ?? null,
            requiredSteps: required.length,
            completedRequiredSteps: required.filter((s) => s.completedAt).length,
            vehicle: row.vehicle,
            status: row.status,
          });
        } else if (!process)
          alerts.push({
            type: "clearance-duration-unavailable",
            shipmentCaseId: row.id,
            durationMs: null,
            thresholdDays: 14,
            vehicle: row.vehicle,
            status: row.status,
          });
      }
    }
    const start = (filters.page - 1) * filters.pageSize;
    return {
      items: alerts.slice(start, start + filters.pageSize),
      pagination: pageInfo(alerts.length, filters.page, filters.pageSize),
      paginationUnit: "alerts",
    };
  },
  async getStages(filters: ReportQuery, now = new Date()) {
    const to = filters.to ? tehranDateBounds(undefined, filters.to).toExclusive! : now;
    const from = filters.from
      ? tehranDateBounds(filters.from).from!
      : new Date(to.getTime() - filters.windowDays * 86400000);
    const stageFilters = { ...filters, from: undefined, to: undefined };
    const values: unknown[] = [];
    const where = caseWhere(stageFilters, values);
    const count = await query<{ total: string }>(
      `SELECT count(*)::text total FROM shipment_cases s ${where ? `${where} AND` : `WHERE`} EXISTS (SELECT 1 FROM shipment_status_history h WHERE h.shipment_case_id=s.id AND h.occurred_at<$${values.push(to)})`,
      values,
    );
    const total = Number(count.rows[0]?.total ?? 0);
    const pageValues = [...values];
    pageValues.push(to);
    let pageClause = "";
    if (filters.stageCursor) {
      pageValues.push(filters.stageCursor);
      pageClause = `AND s.id>$${pageValues.length}`;
    }
    pageValues.push(filters.pageSize);
    const pageRows = await query(
      `SELECT s.id,s.status,COALESCE(jsonb_agg(jsonb_build_object('id',h.id,'fromStatus',h.from_status,'toStatus',h.to_status,'occurredAt',h.occurred_at) ORDER BY h.occurred_at,h.id) FILTER(WHERE h.id IS NOT NULL),'[]'::jsonb) AS history FROM shipment_cases s LEFT JOIN shipment_status_history h ON h.shipment_case_id=s.id AND h.occurred_at<$${values.length + 1} ${where ? `${where} AND` : `WHERE`} EXISTS(SELECT 1 FROM shipment_status_history hx WHERE hx.shipment_case_id=s.id AND hx.occurred_at<$${values.length}) ${pageClause} GROUP BY s.id ORDER BY s.id LIMIT $${pageValues.length}`,
      pageValues,
    );
    const pageItems = pageRows.rows.flatMap((row) =>
      windowStageObservations(row.history as Transition[], row.status, from, to),
    );
    const allHistory = await query<{ id: string; status: string; history: Transition[] }>(
      `SELECT s.id,s.status,COALESCE(jsonb_agg(jsonb_build_object('id',h.id,'fromStatus',h.from_status,'toStatus',h.to_status,'occurredAt',h.occurred_at) ORDER BY h.occurred_at,h.id) FILTER(WHERE h.id IS NOT NULL),'[]'::jsonb) AS history FROM shipment_cases s LEFT JOIN shipment_status_history h ON h.shipment_case_id=s.id AND h.occurred_at<$${values.length + 1} ${where ? `${where} AND` : `WHERE`} EXISTS(SELECT 1 FROM shipment_status_history hx WHERE hx.shipment_case_id=s.id AND hx.occurred_at<$${values.length}) GROUP BY s.id ORDER BY s.id`,
      [...values, to],
    );
    const observations: StageObservation[] = allHistory.rows.flatMap((row) =>
      windowStageObservations(row.history, row.status, from, to),
    );
    const hasMore = pageRows.rows.length === filters.pageSize;
    return {
      window: { from: from.toISOString(), to: to.toISOString(), defaultDays: 30, maxDays: 365 },
      summaries: summarizeStages(observations),
      items: pageItems,
      observationCount: observations.length,
      pagination: {
        pageSize: filters.pageSize,
        total,
        hasMore,
        nextCursor: hasMore ? (pageRows.rows.at(-1)?.id ?? null) : null,
      },
    };
  },
  async getSea(filters: ReportQuery) {
    const vals: unknown[] = [];
    const clauses: string[] = [];
    const bind = (v: unknown) => {
      vals.push(v);
      return `$${vals.length}`;
    };
    if (filters.voyageId) clauses.push(`v.identifier ILIKE ${bind(`%${filters.voyageId}%`)}`);
    if (filters.destination) clauses.push(`v.destination_port=${bind(filters.destination)}`);
    if (filters.status) clauses.push(`s.status=${bind(filters.status)}`);
    if (filters.lifecycle) clauses.push(`s.lifecycle=${bind(filters.lifecycle)}`);
    if (filters.customerId)
      clauses.push(
        `EXISTS(SELECT 1 FROM vehicle_customer_relationships r JOIN customers c ON c.id=r.customer_id WHERE r.vehicle_id=s.vehicle_id AND c.identifier=${bind(filters.customerId)} AND r.ended_at IS NULL)`,
      );
    if (filters.from || filters.to) {
      const dateRange = (column: string) => {
        const terms = [];
        if (filters.from) terms.push(`${column} >= ${bind(filters.from)}::date`);
        if (filters.to) terms.push(`${column} <= ${bind(filters.to)}::date`);
        return terms.join(" AND ");
      };
      clauses.push(`((v.actual_departure_at IS NOT NULL AND ${dateRange("v.actual_departure_at")}) OR (v.actual_arrival_at IS NOT NULL AND ${dateRange("v.actual_arrival_at")}) OR (v.actual_departure_at IS NULL AND v.actual_arrival_at IS NULL AND ${dateRange("v.estimated_departure_at")}))`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const offset = (filters.page - 1) * filters.pageSize;
    const rows = await query(
      `SELECT v.*,count(*) OVER()::int AS total, jsonb_agg(jsonb_build_object('id',a.id,'voyageId',a.voyage_id,'shipmentCaseId',a.shipment_case_id,'actorId',a.actor_id,'assignedAt',a.assigned_at,'removedAt',a.removed_at,'shipmentCase',jsonb_build_object('id',s.id,'identifier',s.identifier,'status',s.status,'lifecycle',s.lifecycle,'vehicle',jsonb_build_object('identifier',vhl.identifier,'vin',vhl.vin))) ORDER BY a.assigned_at) AS assignments FROM sea_voyages v JOIN sea_voyage_case_assignments a ON a.voyage_id=v.id AND a.removed_at IS NULL JOIN shipment_cases s ON s.id=a.shipment_case_id JOIN vehicles vhl ON vhl.id=s.vehicle_id ${where} GROUP BY v.id ORDER BY v.estimated_departure_at DESC LIMIT $${vals.push(filters.pageSize)} OFFSET $${vals.push(offset)}`,
      vals,
    );
    const total = rows.rows.length ? Number(rows.rows[0].total) : 0;
    return {
      items: rows.rows.map((row) => ({
        ...(camelize(withoutTotal(row)) as object),
        assignments: camelize(row.assignments),
        vehicleCount: (row.assignments as unknown[]).length,
      })),
      pagination: pageInfo(total, filters.page, filters.pageSize),
    };
  },
  async getLand(filters: ReportQuery) {
    const vals: unknown[] = [];
    const clauses: string[] = [];
    const bind = (v: unknown) => {
      vals.push(v);
      return `$${vals.length}`;
    };
    if (filters.destination) clauses.push(`t.destination=${bind(filters.destination)}`);
    if (filters.carrierId) clauses.push(`c.identifier ILIKE ${bind(`%${filters.carrierId}%`)}`);
    if (filters.status) clauses.push(`s.status=${bind(filters.status)}`);
    if (filters.lifecycle) clauses.push(`s.lifecycle=${bind(filters.lifecycle)}`);
    if (filters.customerId)
      clauses.push(
        `EXISTS(SELECT 1 FROM vehicle_customer_relationships r JOIN customers cu ON cu.id=r.customer_id WHERE r.vehicle_id=s.vehicle_id AND cu.identifier=${bind(filters.customerId)} AND r.ended_at IS NULL)`,
      );
    if (filters.from || filters.to) {
      const dateRange = (column: string) => {
        const terms = [];
        if (filters.from) terms.push(`${column} >= ${bind(filters.from)}::date`);
        if (filters.to) terms.push(`${column} <= ${bind(filters.to)}::date`);
        return terms.join(" AND ");
      };
      clauses.push(`((t.actual_departure_at IS NOT NULL AND ${dateRange("t.actual_departure_at")}) OR (t.actual_arrival_at IS NOT NULL AND ${dateRange("t.actual_arrival_at")}) OR (t.actual_departure_at IS NULL AND t.actual_arrival_at IS NULL AND ${dateRange("t.planned_departure_at")}))`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const offset = (filters.page - 1) * filters.pageSize;
    const rows = await query(
      `SELECT t.*,to_jsonb(c) AS carrier,count(*) OVER()::int AS total,jsonb_agg(jsonb_build_object('id',a.id,'tripId',a.trip_id,'shipmentCaseId',a.shipment_case_id,'actorId',a.actor_id,'assignedAt',a.assigned_at,'removedAt',a.removed_at,'shipmentCase',${caseJson}) ORDER BY a.assigned_at) AS assignments FROM carrier_trips t JOIN carriers c ON c.id=t.carrier_id JOIN carrier_trip_case_assignments a ON a.trip_id=t.id AND a.removed_at IS NULL JOIN shipment_cases s ON s.id=a.shipment_case_id JOIN vehicles v ON v.id=s.vehicle_id ${where} GROUP BY t.id,c.id ORDER BY t.planned_departure_at DESC LIMIT $${vals.push(filters.pageSize)} OFFSET $${vals.push(offset)}`,
      vals,
    );
    const total = rows.rows.length ? Number(rows.rows[0].total) : 0;
    return {
      items: rows.rows.map((row) => ({
        ...(camelize(withoutTotal(row)) as object),
        assignments: camelize(row.assignments),
        vehicleCount: (row.assignments as unknown[]).length,
      })),
      pagination: pageInfo(total, filters.page, filters.pageSize),
    };
  },
  async getClearance(filters: ReportQuery) {
    const vals: unknown[] = [];
    const clauses: string[] = [];
    const bind = (v: unknown) => {
      vals.push(v);
      return `$${vals.length}`;
    };
    if (filters.lifecycle) clauses.push(`s.lifecycle=${bind(filters.lifecycle)}`);
    if (filters.customerId)
      clauses.push(
        `EXISTS(SELECT 1 FROM vehicle_customer_relationships r JOIN customers c ON c.id=r.customer_id WHERE r.vehicle_id=s.vehicle_id AND c.identifier=${bind(filters.customerId)} AND r.ended_at IS NULL)`,
      );
    clauses.push(
      filters.status
        ? `s.status=${bind(filters.status)}`
        : `s.status IN ('ARRIVED_BEHIND_FENCE','IN_CLEARANCE','CLEARED')`,
    );
    if (filters.from)
      clauses.push(`p.started_at >= ${bind(tehranDateTimeRange(filters.from).gte)}`);
    if (filters.to)
      clauses.push(`p.started_at < ${bind(tehranDateTimeRange(undefined, filters.to).lt)}`);
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const offset = (filters.page - 1) * filters.pageSize;
    const rows = await query(
      `SELECT s.*,${vehicleJson} AS vehicle,CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object('id',p.id,'identifier',p.identifier,'shipmentCaseId',p.shipment_case_id,'assignedEmployeeId',p.assigned_employee_id,'startedAt',p.started_at,'completedAt',p.completed_at,'notes',p.notes,'createdAt',p.created_at,'updatedAt',p.updated_at,'assignedEmployee',(SELECT jsonb_build_object('fullName',e.full_name) FROM employees e WHERE e.id=p.assigned_employee_id)) END AS process,count(*) OVER()::int AS total,COALESCE((SELECT jsonb_agg(jsonb_build_object('handedOverAt',h.handed_over_at) ORDER BY h.handed_over_at) FROM document_handovers h WHERE h.shipment_case_id=s.id),'[]'::jsonb) AS handovers,COALESCE((SELECT jsonb_agg(jsonb_build_object('isRequired',sp.is_required,'completedAt',sp.completed_at) ORDER BY sp.sort_order) FROM clearance_step_progress sp WHERE sp.clearance_process_id=p.id AND sp.is_required=true),'[]'::jsonb) AS steps FROM shipment_cases s JOIN vehicles v ON v.id=s.vehicle_id LEFT JOIN clearance_processes p ON p.shipment_case_id=s.id ${where} ORDER BY s.updated_at DESC LIMIT $${vals.push(filters.pageSize)} OFFSET $${vals.push(offset)}`,
      vals,
    );
    const total = rows.rows.length ? Number(rows.rows[0].total) : 0;
    return {
      items: rows.rows.map((raw) => {
        const row = withoutTotal(raw);
        return {
          ...(camelize(row) as object),
          handovers: camelize(row.handovers),
          clearance: row.clearance_responsibility === "COMPANY" ? camelize(row.process) : null,
          customerResponsibility: row.clearance_responsibility === "CUSTOMER",
          clearanceProcess: row.process
            ? { ...(camelize(row.process) as object), steps: camelize(row.steps) }
            : null,
        };
      }),
      pagination: pageInfo(total, filters.page, filters.pageSize),
    };
  },
};
