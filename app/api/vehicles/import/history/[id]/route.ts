import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(_request: Request, context: RouteContext<"/api/vehicles/import/history/[id]">) {
  if (!await getCurrentEmployee()) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const { id } = await context.params;
  const batches = await query(`SELECT b.id,b.filename,COALESCE(s.vessel_name,b.vessel_name) AS "vesselName",COALESCE(s.part_number::text,b.requested_part_number::text) AS "partNumber",b.created_at AS "createdAt",b.confirmed_at AS "confirmedAt",b.total_rows AS "totalRows",b.imported_rows AS "importedRows",b.skipped_rows AS "skippedRows",b.failed_rows AS "failedRows",b.rejected_rows AS "rejectedRows",b.status FROM vehicle_import_batches b LEFT JOIN vessel_shipments s ON s.id=b.vessel_shipment_id WHERE b.id = $1 AND b.confirmed_at IS NOT NULL`, [id]);
  const batch = batches.rows[0];
  if (!batch) return Response.json({ error: { code: "NOT_FOUND", message: "سابقه ورود گروهی پیدا نشد." } }, { status: 404 });
  const rows = await query(`SELECT excel_row_number AS "excelRowNumber", vin AS "chassisSuffix", vehicle_data AS "vehicleData", import_data AS "importData", classification, outcome, errors, vehicle_id AS "vehicleId" FROM vehicle_import_rows WHERE batch_id = $1 ORDER BY excel_row_number ASC`, [id]);
  return Response.json({ data: { ...batch, rows: rows.rows } });
}
