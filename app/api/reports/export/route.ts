import { authorizeAdminApi } from "@/lib/auth/api";
import { financeService } from "@/lib/reports/finance-service";
import { toFinanceQuery } from "@/lib/reports/finance-validation";
import { createCsv, createXlsx, MAX_REPORT_EXPORT_ROWS } from "@/lib/reports/export";
import { reportsService } from "@/lib/reports/service";
import { reportQuerySchema } from "@/lib/reports/validation";
import { authorized } from "@/lib/transport/http";

type Row = Record<string, unknown>;
function nested(row: Row, key: string, field: string) {
  const value = row[key];
  return value && typeof value === "object" ? (value as Row)[field] : undefined;
}
function assignmentCount(row: Row) {
  const count = nested(row, "_count", "assignments");
  return typeof count === "number" ? count : Array.isArray(row.assignments) ? row.assignments.length : 0;
}
const dateOnlyCell = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === "string" ? value.slice(0, 10) : value;
const operationalColumns: Record<string, { headers: string[]; values: (item: Row) => unknown[] }> = {
  shipments: { headers: ["شماره پرونده", "VIN", "سازنده", "مدل", "وضعیت فعلی", "چرخه پرونده", "تاریخ ETA", "آخرین تغییر"], values: x => [x.id, nested(x, "vehicle", "vin"), nested(x, "vehicle", "manufacturer"), nested(x, "vehicle", "model"), x.status, x.lifecycle, dateOnlyCell(x.estimatedArrivalAt), x.updatedAt] },
  sea: { headers: ["شناسه سفر", "کشتی", "بندر مقصد", "تاریخ حرکت", "تاریخ ورود", "تعداد خودرو"], values: x => [x.identifier, x.vesselName, x.destinationPort, dateOnlyCell(x.actualDepartureAt ?? x.estimatedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), assignmentCount(x)] },
  land: { headers: ["شناسه حامل", "پلاک", "راننده", "مبدأ", "مقصد", "تاریخ حرکت", "تاریخ ورود", "تعداد خودرو"], values: x => [nested(x, "carrier", "identifier"), nested(x, "carrier", "registrationPlate"), nested(x, "carrier", "driverName"), x.origin, x.destination, dateOnlyCell(x.actualDepartureAt ?? x.plannedDepartureAt), dateOnlyCell(x.actualArrivalAt ?? x.estimatedArrivalAt), assignmentCount(x)] },
  clearance: { headers: ["شماره پرونده", "VIN", "وضعیت", "مسئولیت ترخیص", "زمان شروع ترخیص"], values: x => [x.id, nested(x, "vehicle", "vin"), x.status, x.clearanceResponsibility, nested(x, "clearance", "startedAt")] },
  delays: { headers: ["شماره پرونده", "VIN", "وضعیت", "نوع هشدار"], values: x => [x.shipmentCaseId, nested(x, "vehicle", "vin"), x.status, x.type] },
  stages: { headers: ["شماره پرونده", "وضعیت", "مدت (میلی‌ثانیه)"], values: x => [x.shipmentCaseId, x.status, x.durationMs] },
  overview: { headers: ["شماره پرونده", "وضعیت", "تاریخ تخمینی", "تأیید ورود"], values: x => [x.shipmentCaseId, x.status, x.eta, x.arrivalConfirmedAt] },
};

function fileResponse(format: "csv" | "xlsx", name: string, headers: string[], rows: unknown[][], generatedAt: string, filters: Record<string, unknown>, vinColumn?: number) {
  if (rows.length > MAX_REPORT_EXPORT_ROWS) return Response.json({ error: { code: "EXPORT_LIMIT_EXCEEDED", message: "گزارش بیش از ۵۰۰۰ ردیف است؛ فیلترها را محدود کنید." } }, { status: 400 });
  if (format === "csv") return new Response(createCsv(name, headers, rows, generatedAt, filters), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename=${name}.csv`, "cache-control": "private, no-store" } });
  return createXlsx(name, headers, rows, generatedAt, filters, vinColumn).then(file => new Response(file, { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename=${name}.xlsx`, "cache-control": "private, no-store" } }));
}

async function operationalPage(query: ReturnType<typeof reportQuerySchema.parse>) {
  const filters = { ...query, pageSize: 100 };
  if (query.report === "overview") { const result = await reportsService.getOverview(filters); return { items: result.overdue as unknown[], pagination: result.overduePagination }; }
  if (query.report === "shipments") return reportsService.getShipments(filters);
  if (query.report === "delays") return reportsService.getDelays(filters);
  if (query.report === "stages") return reportsService.getStages(filters);
  if (query.report === "sea") return reportsService.getSea(filters);
  if (query.report === "land") return reportsService.getLand(filters);
  return reportsService.getClearance(filters);
}

type OperationalPage = Awaited<ReturnType<typeof operationalPage>>;
function nextOperationalQuery(query: ReturnType<typeof reportQuerySchema.parse>, result: OperationalPage) {
  if (query.report === "overview") {
    if (!("nextCursor" in result.pagination) || !result.pagination.nextCursor) return null;
    return { ...query, cursor: result.pagination.nextCursor };
  }
  if (query.report === "stages") {
    if (!("nextCursor" in result.pagination) || !result.pagination.nextCursor) return null;
    return { ...query, stageCursor: result.pagination.nextCursor };
  }
  if (!("nextPage" in result.pagination) || !result.pagination.nextPage) return null;
  return { ...query, page: result.pagination.nextPage };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "csv";
  const finance = url.searchParams.get("scope") === "finance";
  if (format !== "csv" && format !== "xlsx") return Response.json({ error: { code: "VALIDATION_ERROR", message: "format must be csv or xlsx" } }, { status: 400 });

  if (finance) {
    const auth = await authorizeAdminApi(); if (auth.response) return auth.response;
    try {
      const filters = toFinanceQuery(url.searchParams);
      const records = await financeService.exportRows(filters, MAX_REPORT_EXPORT_ROWS);
      const rows = records.map(item => [nested(item, "vehicle", "vin"), nested(item, "category", "name"), item.description, item.currency, item.amount, item.paidAmount, item.outstandingAmount, item.paymentStatus, dateOnlyCell(item.incurredAt)]);
      return await fileResponse(format, "financial-report", ["VIN", "دسته هزینه", "شرح", "ارز", "هزینه", "پرداخت‌شده", "مانده", "وضعیت پرداخت", "تاریخ هزینه"], rows, new Date().toISOString(), Object.fromEntries(url.searchParams), 0);
    } catch (error) { return Response.json({ error: { code: "VALIDATION_ERROR", message: error instanceof Error ? error.message : "Invalid filters" } }, { status: 400 }); }
  }

  const auth = await authorized(request); if (auth.response) return auth.response;
  try {
    let query = reportQuerySchema.parse(Object.fromEntries(url.searchParams));
    const items: Row[] = [];
    while (true) {
      const result = await operationalPage(query);
      items.push(...result.items as Row[]);
      if (items.length > MAX_REPORT_EXPORT_ROWS || !result.pagination.hasMore) break;
      const next = nextOperationalQuery(query, result);
      if (!next) break;
      query = next;
    }
    const columns = operationalColumns[query.report];
    const rows = items.map(columns.values);
    return await fileResponse(format, `operational-${query.report}`, columns.headers, rows, new Date().toISOString(), Object.fromEntries(url.searchParams), query.report === "overview" || query.report === "delays" ? 1 : undefined);
  } catch (error) { return Response.json({ error: { code: "VALIDATION_ERROR", message: error instanceof Error ? error.message : "Invalid filters" } }, { status: 400 }); }
}
