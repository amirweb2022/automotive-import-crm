import { authorizeAdminApi } from "@/lib/auth/api";
import { financeService } from "@/lib/reports/finance-service";
import { toFinanceQuery } from "@/lib/reports/finance-validation";
import { createCsv, createXlsx, MAX_REPORT_EXPORT_ROWS } from "@/lib/reports/export";
import { formatPart } from "@/lib/vessels/part";
import { reportsService } from "@/lib/reports/service";
import { reportQuerySchema } from "@/lib/reports/validation";
import { authorized } from "@/lib/transport/http";
import { operationalColumns } from "@/lib/reports/operational-export";
import { persianErrorMessage } from "@/lib/http/error-message";

type Row = Record<string, unknown>;
function nested(row: Row, key: string, field: string) {
  const value = row[key];
  return value && typeof value === "object" ? (value as Row)[field] : undefined;
}
const dateOnlyCell = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : typeof value === "string" ? value.slice(0, 10) : value;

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
  if (format !== "csv" && format !== "xlsx") return Response.json({ error: { code: "VALIDATION_ERROR", message: "قالب خروجی باید CSV یا Excel باشد." } }, { status: 400 });

  if (finance) {
    const auth = await authorizeAdminApi(); if (auth.response) return auth.response;
    try {
      const filters = toFinanceQuery(url.searchParams);
      const records = await financeService.exportRows(filters, MAX_REPORT_EXPORT_ROWS);
      const rows = records.map(item => [nested(item, "vehicle", "vin"), item.vesselName ?? "تعیین نشده", formatPart(typeof item.partNumber === "string" ? item.partNumber : null), nested(item, "category", "name"), item.description, item.currency, item.amount, item.paidAmount, item.outstandingAmount, item.paymentStatus, dateOnlyCell(item.incurredAt)]);
      return await fileResponse(format, "financial-report", ["شماره شاسی", "نام کشتی", "پارت", "دسته هزینه", "شرح", "ارز", "هزینه", "پرداخت‌شده", "مانده", "وضعیت پرداخت", "تاریخ هزینه"], rows, new Date().toISOString(), Object.fromEntries(url.searchParams), 0);
    } catch (error) { console.error("Financial report export failed", error); return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400, message: error instanceof Error ? error.message : undefined }) } }, { status: 400 }); }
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
  } catch (error) { console.error("Operational report export failed", error); return Response.json({ error: { code: "VALIDATION_ERROR", message: persianErrorMessage({ code: "VALIDATION_ERROR", status: 400, message: error instanceof Error ? error.message : undefined }) } }, { status: 400 }); }
}
