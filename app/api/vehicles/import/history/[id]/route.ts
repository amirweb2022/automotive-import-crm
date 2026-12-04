import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(_request: Request, context: RouteContext<"/api/vehicles/import/history/[id]">) {
  if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const { id } = await context.params;
  const batches = await query(`SELECT id, filename, created_at AS "createdAt", confirmed_at AS "confirmedAt", total_rows AS "totalRows", imported_rows AS "importedRows", skipped_rows AS "skippedRows", failed_rows AS "failedRows", rejected_rows AS "rejectedRows", status FROM vehicle_import_batches WHERE id = $1`, [id]);
  const batch = batches.rows[0];
  if (!batch) return Response.json({ error: { code: "NOT_FOUND", message: "سابقه ورود گروهی پیدا نشد." } }, { status: 404 });
  const rows = await query(`SELECT excel_row_number AS "excelRowNumber", vin AS "chassisSuffix", vehicle_data AS "vehicleData", import_data AS "importData", classification, outcome, errors, vehicle_id AS "vehicleId" FROM vehicle_import_rows WHERE batch_id = $1 ORDER BY excel_row_number ASC`, [id]);
  return Response.json({ data: { ...batch, rows: rows.rows } });
}
