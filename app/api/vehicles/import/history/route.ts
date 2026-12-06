import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
export async function GET() {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const result = await query(`SELECT b.id,b.filename,COALESCE(s.vessel_name,b.vessel_name) AS "vesselName",COALESCE(s.part_number::text,b.requested_part_number::text) AS "partNumber",b.created_at AS "createdAt",b.confirmed_at AS "confirmedAt",b.total_rows AS "totalRows",b.imported_rows AS "importedRows",b.skipped_rows AS "skippedRows",b.failed_rows AS "failedRows",b.rejected_rows AS "rejectedRows",b.status FROM vehicle_import_batches b LEFT JOIN vessel_shipments s ON s.id=b.vessel_shipment_id WHERE b.confirmed_at IS NOT NULL ORDER BY b.created_at DESC LIMIT 50`);
  return Response.json({ data: result.rows });
}
