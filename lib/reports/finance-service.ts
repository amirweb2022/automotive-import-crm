import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { FinanceQuery } from "./finance-validation";
import { dateOnlyToDate } from "@/lib/date-only";

const zero = () => new Prisma.Decimal(0);
const add = (map: Map<string, Prisma.Decimal>, key: string, value: Prisma.Decimal) => map.set(key, (map.get(key) ?? zero()).plus(value));
function pageInfo(total: number, page: number, pageSize: number) {
  const totalPages = Math.ceil(total / pageSize);
  return { page, pageSize, total, totalPages, hasMore: page < totalPages, nextPage: page < totalPages ? page + 1 : null };
}
function whereFor(filters: FinanceQuery) {
  const incurredAt = { ...(filters.from ? { gte: dateOnlyToDate(filters.from) } : {}), ...(filters.to ? { lte: dateOnlyToDate(filters.to) } : {}) };
  return {
    ...(filters.vehicleId ? { vehicleId: filters.vehicleId } : {}),
    ...(filters.vin || filters.customerId ? { vehicle: { ...(filters.vin ? { vin: filters.vin } : {}), ...(filters.customerId ? { customerRelationships: { some: { customerId: filters.customerId, endedAt: null } } } : {}) } } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}), ...(filters.currency ? { currency: filters.currency } : {}),
    ...((filters.from || filters.to) ? { incurredAt } : {}),
  };
}
function costStatus(amount: Prisma.Decimal, paid: Prisma.Decimal) {
  return paid.isZero() ? "UNPAID" : paid.equals(amount) ? "PAID" : "PARTIALLY_PAID";
}

export const financeService = {
  async exportRows(filters: FinanceQuery, limit = 5000) {
    const rows: Array<Record<string, unknown>> = []; let cursor: { id: string } | undefined;
    while (rows.length <= limit) {
      const batch = await prisma.vehicleCost.findMany({ where: whereFor(filters), select: { id: true, vehicleId: true, categoryId: true, description: true, amount: true, currency: true, incurredAt: true, vehicle: { select: { vin: true } }, category: { select: { name: true } }, payments: { select: { amount: true } } }, orderBy: [{ incurredAt: "desc" }, { id: "asc" }], take: 100, ...(cursor ? { cursor, skip: 1 } : {}) });
      if (!batch.length) break;
      for (const cost of batch) {
        const paid = cost.payments.reduce((sum, payment) => sum.plus(payment.amount), zero()); const status = costStatus(cost.amount, paid);
        if (filters.status && filters.status !== status) continue;
        rows.push({ ...cost, amount: cost.amount.toString(), paidAmount: paid.toString(), outstandingAmount: cost.amount.minus(paid).toString(), paymentStatus: status });
        if (rows.length > limit) return rows;
      }
      if (batch.length < 100) break; cursor = { id: batch.at(-1)!.id };
    }
    return rows;
  },
  async matchingCostIds(filters: FinanceQuery) {
    if (!filters.status) return undefined;
    const ids: string[] = []; let cursor: { id: string } | undefined;
    while (true) {
      const batch = await prisma.vehicleCost.findMany({ where: whereFor(filters), select: { id: true, amount: true, payments: { select: { amount: true } } }, orderBy: [{ incurredAt: "desc" }, { id: "asc" }], take: 100, ...(cursor ? { cursor, skip: 1 } : {}) });
      for (const item of batch) if (costStatus(item.amount, item.payments.reduce((sum, payment) => sum.plus(payment.amount), zero())) === filters.status) ids.push(item.id);
      if (batch.length < 100) break; cursor = { id: batch.at(-1)!.id };
    }
    return ids;
  },
  async list(filters: FinanceQuery) {
    const where = whereFor(filters);
    const totalsRows = filters.status ? [] : await prisma.vehicleCost.groupBy({ by: ["currency"], where, _sum: { amount: true } });
    const totals = new Map<string, { costs: Prisma.Decimal; payments: Prisma.Decimal }>();
    for (const row of totalsRows) totals.set(row.currency, { costs: row._sum.amount ?? zero(), payments: zero() });
    const displayCosts: Array<Record<string, unknown>> = [];
    let matchingCount = 0; let cursor: { id: string } | undefined;
    while (true) {
      const costs = await prisma.vehicleCost.findMany({ where, select: { id: true, vehicleId: true, categoryId: true, description: true, amount: true, currency: true, incurredAt: true, vehicle: { select: { vin: true, manufacturer: true, model: true } }, category: { select: { name: true } }, payments: { select: { amount: true } } }, orderBy: [{ incurredAt: "desc" }, { id: "asc" }], take: 100, ...(cursor ? { cursor, skip: 1 } : {}) });
      if (!costs.length) break;
      for (const cost of costs) {
      const paid = cost.payments.reduce((sum, payment) => sum.plus(payment.amount), zero());
      const status = costStatus(cost.amount, paid);
      if (filters.status && filters.status !== status) continue;
      const entry = totals.get(cost.currency) ?? { costs: zero(), payments: zero() }; if (filters.status) entry.costs = entry.costs.plus(cost.amount); entry.payments = entry.payments.plus(paid); totals.set(cost.currency, entry);
      if (matchingCount >= (filters.page - 1) * filters.pageSize && displayCosts.length < filters.pageSize) displayCosts.push({ ...cost, amount: cost.amount.toString(), paidAmount: paid.toString(), outstandingAmount: cost.amount.minus(paid).toString(), paymentStatus: status });
      matchingCount++;
      }
      cursor = { id: costs.at(-1)!.id };
      if (costs.length < 100) break;
    }
    const total = matchingCount;
    return { generatedAt: new Date().toISOString(), dateField: "VehicleCost.incurredAt", summaryDateField: "Costs: VehicleCost.incurredAt; payment transactions: CostPayment.paidAt", totals: [...totals].map(([currency, value]) => ({ currency, costs: value.costs.toString(), payments: value.payments.toString(), outstanding: value.costs.minus(value.payments).toString() })), items: displayCosts, pagination: pageInfo(total, filters.page, filters.pageSize) };
  },
  async payments(filters: FinanceQuery) {
    const ids = await this.matchingCostIds({ ...filters, from: undefined, to: undefined });
  const paymentWhere = { cost: { ...whereFor({ ...filters, from: undefined, to: undefined }), ...(ids ? { id: { in: ids } } : {}) }, ...(filters.from || filters.to ? { paidAt: { ...(filters.from ? { gte: dateOnlyToDate(filters.from) } : {}), ...(filters.to ? { lte: dateOnlyToDate(filters.to) } : {}) } } : {}) };
    const grouped = await prisma.costPayment.groupBy({ by: ["vehicleCostId"], where: paymentWhere, _sum: { amount: true } });
    const currencies = new Map<string, Prisma.Decimal>();
    if (grouped.length) {
      const rows = await prisma.vehicleCost.findMany({ where: { id: { in: grouped.map(row => row.vehicleCostId) } }, select: { id: true, currency: true } });
      const currenciesById = new Map(rows.map(row => [row.id, row.currency]));
      for (const payment of grouped) add(currencies, currenciesById.get(payment.vehicleCostId) ?? "", payment._sum.amount ?? zero());
    }
    return [...currencies].map(([currency, amount]) => ({ currency, total: amount.toString() }));
  },
  async categories(filters: FinanceQuery) {
    const ids = await this.matchingCostIds(filters);
    const rows = await prisma.vehicleCost.groupBy({ by: ["categoryId", "currency"], where: { ...whereFor(filters), ...(ids ? { id: { in: ids } } : {}) }, _sum: { amount: true }, _count: { _all: true } });
    const names = await prisma.costCategory.findMany({ where: { id: { in: [...new Set(rows.map(row => row.categoryId))] } }, select: { id: true, name: true } });
    const labels = new Map(names.map(item => [item.id, item.name]));
    return rows.map(row => ({ categoryId: row.categoryId, category: labels.get(row.categoryId) ?? "", currency: row.currency, total: (row._sum.amount ?? zero()).toString(), costCount: row._count._all }));
  },
  async vehicles(filters: FinanceQuery) {
    const ids = await this.matchingCostIds(filters);
    const where = { ...whereFor(filters), ...(ids ? { id: { in: ids } } : {}) };
    const grouped = new Map<string, { vehicleId: string; vehicle: { vin: string; manufacturer: string; model: string }; currency: string; costs: Prisma.Decimal; payments: Prisma.Decimal; count: number }>();
    let cursor: { id: string } | undefined;
    while (true) {
      const costs = await prisma.vehicleCost.findMany({ where, select: { id: true, vehicleId: true, currency: true, amount: true, payments: { select: { amount: true } }, vehicle: { select: { vin: true, manufacturer: true, model: true } } }, orderBy: [{ id: "asc" }], take: 100, ...(cursor ? { cursor, skip: 1 } : {}) });
      if (!costs.length) break;
      for (const item of costs) {
      const key = `${item.vehicleId}:${item.currency}`;
      const row = grouped.get(key) ?? { vehicleId: item.vehicleId, vehicle: item.vehicle, currency: item.currency, costs: zero(), payments: zero(), count: 0 };
      row.costs = row.costs.plus(item.amount); row.payments = row.payments.plus(item.payments.reduce((sum, payment) => sum.plus(payment.amount), zero())); row.count++; grouped.set(key, row);
      }
      if (costs.length < 100) break; cursor = { id: costs.at(-1)!.id };
    }
    const all = [...grouped.values()]; const total = all.length;
    return { items: all.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize).map(row => ({ ...row, costs: row.costs.toString(), payments: row.payments.toString(), outstanding: row.costs.minus(row.payments).toString() })), pagination: pageInfo(total, filters.page, filters.pageSize) };
  },
};
