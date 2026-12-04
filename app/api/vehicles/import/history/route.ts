import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
export async function GET() {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const result = await query(`SELECT id, filename, created_at AS "createdAt", confirmed_at AS "confirmedAt", total_rows AS "totalRows", imported_rows AS "importedRows", skipped_rows AS "skippedRows", failed_rows AS "failedRows", rejected_rows AS "rejectedRows", status FROM vehicle_import_batches ORDER BY created_at DESC LIMIT 50`);
  return Response.json({ data: result.rows });
}
