import "server-only";
import { query } from "@/lib/db";
import { decimal4, decimal4Text } from "@/lib/decimal4";
import type { FinanceQuery } from "./finance-validation";

type FinanceRow = {
  id: string;
  vehicleId: string;
  categoryId: string;
  description: string | null;
  amount: string;
  paidAmount: string;
  currency: string;
  incurredAt: Date;
  vin: string;
  manufacturer: string | null;
  model: string | null;
  vesselName:string|null;
  partNumber:string|null;
  category: string;
  paymentStatus: "UNPAID" | "PAID" | "PARTIALLY_PAID";
};
const fmt = (value: string | number) => {
  const text = String(value);
  if (!text.includes(".")) return text;
  return text.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1");
};
const subtract = (left: string | number, right: string | number) =>
  fmt(decimal4Text(decimal4(left) - decimal4(right)));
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

function whereFor(filters: FinanceQuery, alias = "c", values: unknown[] = []) {
  const clauses: string[] = [];
  if (filters.vehicleId) {
    values.push(filters.vehicleId);
    clauses.push(`v.identifier=$${values.length}`);
  }
  if (filters.vin) {
    values.push(filters.vin);
    clauses.push(`v.vin=$${values.length}`);
  }
  if(filters.q){values.push(`%${filters.q}%`);clauses.push(`(v.identifier ILIKE $${values.length} OR v.vin ILIKE $${values.length} OR COALESCE(vs.vessel_name,'') ILIKE $${values.length} OR COALESCE(vs.part_number::text,'') ILIKE $${values.length})`);}
  if(filters.vesselName){values.push(filters.vesselName);clauses.push(`vs.vessel_name=$${values.length}`);}
  if(filters.partNumber){values.push(filters.partNumber);clauses.push(`vs.part_number=$${values.length}::bigint`);}
  if (filters.customerId) {
    values.push(filters.customerId);
    clauses.push(
      `EXISTS (SELECT 1 FROM vehicle_customer_relationships r JOIN customers cu ON cu.id=r.customer_id WHERE r.vehicle_id=${alias}.vehicle_id AND r.ended_at IS NULL AND cu.identifier=$${values.length})`,
    );
  }
  if (filters.categoryId) {
    values.push(`%${filters.categoryId}%`);
    clauses.push(`cat.name ILIKE $${values.length}`);
  }
  if (filters.currency) {
    values.push(filters.currency);
    clauses.push(`${alias}.currency=$${values.length}`);
  }
  if (filters.from) {
    values.push(filters.from);
    clauses.push(`${alias}.incurred_at >= $${values.length}::date`);
  }
  if (filters.to) {
    values.push(filters.to);
    clauses.push(`${alias}.incurred_at <= $${values.length}::date`);
  }
  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
}

const costCte = (filter: string) => `WITH filtered AS (
  SELECT c.id,c.vehicle_id AS "vehicleId",c.category_id AS "categoryId",c.description,c.amount::text AS amount,
    c.currency,c.incurred_at AS "incurredAt",v.vin,v.manufacturer,v.model,vs.vessel_name AS "vesselName",vs.part_number::text AS "partNumber",cat.name AS "category",
    COALESCE(sum(p.amount),0)::text AS "paidAmount"
  FROM vehicle_costs c JOIN vehicles v ON v.id=c.vehicle_id JOIN cost_categories cat ON cat.id=c.category_id
  LEFT JOIN cost_payments p ON p.vehicle_cost_id=c.id
  LEFT JOIN LATERAL (SELECT sc.id FROM shipment_cases sc WHERE sc.vehicle_id=v.id ORDER BY CASE WHEN sc.lifecycle='OPEN' THEN 0 ELSE 1 END,sc.created_at DESC,sc.id DESC LIMIT 1) case_pick ON true
  LEFT JOIN LATERAL (SELECT a.vessel_shipment_id FROM vessel_shipment_case_assignments a WHERE a.shipment_case_id=case_pick.id ORDER BY a.assigned_at DESC,a.id DESC LIMIT 1) assignment_pick ON true
  LEFT JOIN vessel_shipments vs ON vs.id=assignment_pick.vessel_shipment_id ${filter}
  GROUP BY c.id,v.id,cat.id,vs.vessel_name,vs.part_number
), eligible AS (
  SELECT *, CASE WHEN "paidAmount"::numeric=0 THEN 'UNPAID' WHEN "paidAmount"::numeric=amount::numeric THEN 'PAID' ELSE 'PARTIALLY_PAID' END AS "paymentStatus" FROM filtered
)`;

export const financeService = {
  async exportRows(filters: FinanceQuery, limit = 5000) {
    const values: unknown[] = [];
    const where = whereFor(filters, "c", values);
    const rows = await query<FinanceRow>(
      `${costCte(where)} SELECT * FROM eligible ${filters.status ? `WHERE "paymentStatus"=$${values.push(filters.status)}` : ""} ORDER BY "incurredAt" DESC,id ASC LIMIT ${Math.max(0, limit + 1)}`,
      values,
    );
    return rows.rows.map((row) => ({
      ...row,
      amount: fmt(row.amount),
      paidAmount: fmt(row.paidAmount),
      outstandingAmount: subtract(row.amount, row.paidAmount),
      paymentStatus: row.paymentStatus,
    }));
  },
  async matchingCostIds(filters: FinanceQuery) {
    if (!filters.status) return undefined;
    const values: unknown[] = [];
    const where = whereFor({ ...filters, from: undefined, to: undefined }, "c", values);
    values.push(filters.status);
    const rows = await query<{ id: string }>(
      `${costCte(where)} SELECT id FROM eligible WHERE "paymentStatus"=$${values.length}`,
      values,
    );
    return rows.rows.map((row) => row.id);
  },
  async list(filters: FinanceQuery) {
    const values: unknown[] = [];
    const where = whereFor(filters, "c", values);
    const statusClause = filters.status
      ? `WHERE "paymentStatus"=$${values.push(filters.status)}`
      : "";
    const totalResult = await query<{ total: string }>(
      `${costCte(where)} SELECT count(*)::text AS total FROM eligible ${statusClause}`,
      values,
    );
    const total = Number(totalResult.rows[0]?.total ?? 0);
    const totalsValues = values.slice(0, values.length - (filters.status ? 1 : 0));
    const totalsStatus = filters.status
      ? `WHERE "paymentStatus"=$${totalsValues.push(filters.status)}`
      : "";
    const totalsResult = await query<{
      currency: string;
      costs: string;
      payments: string;
      outstanding: string;
    }>(
      `${costCte(where)} SELECT currency,sum(amount::numeric)::text AS costs,sum("paidAmount"::numeric)::text AS payments,sum(amount::numeric-"paidAmount"::numeric)::text AS outstanding FROM eligible ${totalsStatus} GROUP BY currency ORDER BY currency`,
      totalsValues,
    );
    const itemValues = values.slice(0, values.length - (filters.status ? 1 : 0));
    const itemStatus = filters.status
      ? `WHERE "paymentStatus"=$${itemValues.push(filters.status)}`
      : "";
    itemValues.push(filters.pageSize, (filters.page - 1) * filters.pageSize);
    const items = await query<FinanceRow>(
      `${costCte(where)} SELECT * FROM eligible ${itemStatus} ORDER BY "incurredAt" DESC,id ASC LIMIT $${itemValues.length - 1} OFFSET $${itemValues.length}`,
      itemValues,
    );
    return {
      generatedAt: new Date().toISOString(),
      dateField: "VehicleCost.incurredAt",
      summaryDateField: "Costs: VehicleCost.incurredAt; payment transactions: CostPayment.paidAt",
      totals: totalsResult.rows.map((r) => ({
        currency: r.currency,
        costs: fmt(r.costs),
        payments: fmt(r.payments),
        outstanding: fmt(r.outstanding),
      })),
      items: items.rows.map((r) => ({
        ...r,
        amount: fmt(r.amount),
        paidAmount: fmt(r.paidAmount),
        outstandingAmount: subtract(r.amount, r.paidAmount),
        paymentStatus: r.paymentStatus,
      })),
      pagination: pageInfo(total, filters.page, filters.pageSize),
    };
  },
  async payments(filters: FinanceQuery) {
    const values: unknown[] = [];
    const where = whereFor({ ...filters, from: undefined, to: undefined }, "c", values);
    const dateFilters: string[] = [];
    if (filters.from) {
      values.push(filters.from);
      dateFilters.push(`p.paid_at >= $${values.length}::date`);
    }
    if (filters.to) {
      values.push(filters.to);
      dateFilters.push(`p.paid_at <= $${values.length}::date`);
    }
    const statusFilter = filters.status
      ? `(CASE WHEN COALESCE((SELECT sum(px.amount) FROM cost_payments px WHERE px.vehicle_cost_id=c.id),0)=0 THEN 'UNPAID' WHEN COALESCE((SELECT sum(px.amount) FROM cost_payments px WHERE px.vehicle_cost_id=c.id),0)=c.amount THEN 'PAID' ELSE 'PARTIALLY_PAID' END)=$${values.push(filters.status)}`
      : "";
    const paymentWhere = [where.replace(/^WHERE\s*/, ""), ...dateFilters, statusFilter]
      .filter(Boolean)
      .join(" AND ");
    const rows = await query<{ currency: string; total: string }>(
      `SELECT c.currency,sum(p.amount)::text AS total FROM vehicle_costs c JOIN vehicles v ON v.id=c.vehicle_id JOIN cost_categories cat ON cat.id=c.category_id JOIN cost_payments p ON p.vehicle_cost_id=c.id LEFT JOIN LATERAL (SELECT sc.id FROM shipment_cases sc WHERE sc.vehicle_id=v.id ORDER BY CASE WHEN sc.lifecycle='OPEN' THEN 0 ELSE 1 END,sc.created_at DESC,sc.id DESC LIMIT 1) case_pick ON true LEFT JOIN LATERAL (SELECT a.vessel_shipment_id FROM vessel_shipment_case_assignments a WHERE a.shipment_case_id=case_pick.id ORDER BY a.assigned_at DESC,a.id DESC LIMIT 1) assignment_pick ON true LEFT JOIN vessel_shipments vs ON vs.id=assignment_pick.vessel_shipment_id ${paymentWhere ? `WHERE ${paymentWhere}` : ""} GROUP BY c.id,c.currency,c.amount ORDER BY c.currency`,
      values,
    );
    const totals = new Map<string, bigint>();
    for (const row of rows.rows)
      totals.set(row.currency, (totals.get(row.currency) ?? BigInt(0)) + decimal4(row.total));
    return [...totals].map(([currency, total]) => ({ currency, total: fmt(decimal4Text(total)) }));
  },
  async categories(filters: FinanceQuery) {
    const values: unknown[] = [];
    const where = whereFor(filters, "c", values);
    const status = filters.status ? `WHERE "paymentStatus"=$${values.push(filters.status)}` : "";
    const rows = await query(
      `${costCte(where)} SELECT "categoryId",category,currency,sum(amount::numeric)::text AS total,count(*)::int AS "costCount" FROM eligible ${status} GROUP BY "categoryId",category,currency ORDER BY category,currency`,
      values,
    );
    return rows.rows.map((row) => ({ ...row, total: fmt(row.total) }));
  },
  async vehicles(filters: FinanceQuery) {
    const values: unknown[] = [];
    const where = whereFor(filters, "c", values);
    const status = filters.status ? `WHERE "paymentStatus"=$${values.push(filters.status)}` : "";
    const rows = await query(
      `${costCte(where)} SELECT "vehicleId",jsonb_build_object('vin',vin,'manufacturer',manufacturer,'model',model,'vesselName',"vesselName",'partNumber',"partNumber") AS vehicle,currency,sum(amount::numeric)::text AS costs,sum("paidAmount"::numeric)::text AS payments,count(*)::int AS count FROM eligible ${status} GROUP BY "vehicleId",vehicle,currency ORDER BY "vehicleId",currency`,
      values,
    );
    const all = rows.rows.map((row) => ({
      ...row,
      costs: fmt(row.costs),
      payments: fmt(row.payments),
      outstanding: subtract(row.costs, row.payments),
    }));
    return {
      items: all.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize),
      pagination: pageInfo(all.length, filters.page, filters.pageSize),
    };
  },
};
