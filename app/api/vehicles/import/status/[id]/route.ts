import { cookies } from "next/headers";
import { getCurrentEmployee } from "@/lib/auth";
import { query } from "@/lib/db";
import { confirmImport, IMPORT_PROCESSING_STALE_MS } from "@/lib/vehicles/excel";

export async function GET(_request: Request, context: RouteContext<"/api/vehicles/import/status/[id]">) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "ورود الزامی است." } }, { status: 401 });
  const { id } = await context.params;
  const result = await query(`SELECT id, status, processing_started_at AS "processingStartedAt", imported_rows AS "importedRows", skipped_rows AS "skippedRows", failed_rows AS "failedRows", rejected_rows AS "rejectedRows" FROM vehicle_import_batches WHERE id = $1 AND uploaded_by_id = $2`, [id, employee.id]);
  const batch = result.rows[0] as { id: string; status: string; processingStartedAt: Date | null; importedRows: number; skippedRows: number; failedRows: number; rejectedRows: number } | undefined;
  if (!batch) return Response.json({ error: { code: "BATCH_NOT_FOUND", message: "پیش‌نمایش پیدا نشد." } }, { status: 404 });
  const stale = batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt.getTime() < Date.now() - IMPORT_PROCESSING_STALE_MS);
  if (stale) {
    const token = (await cookies()).get(`vehicle_import_${id}`)?.value ?? null;
    try {
      const recovered = await confirmImport(id, token, employee.id);
      return Response.json({ data: { status: recovered.processing ? "PROCESSING" : "COMPLETED", ...recovered } });
    } catch (error) {
      console.error("Stale vehicle import recovery failed", error);
      return Response.json({ error: { code: "IMPORT_RECOVERY_FAILED", message: "بازیابی ورود گروهی ناموفق بود؛ سامانه دوباره تلاش می‌کند." } }, { status: 503 });
    }
  }
  return Response.json({ data: { status: batch.status, imported: batch.importedRows, skipped: batch.skippedRows, failed: batch.failedRows, rejected: batch.rejectedRows } });
}
