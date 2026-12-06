import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { query } from "@/lib/db";
import { confirmImport, ImportWorkflowError, MAX_IMPORT_BYTES, parseWorkbook, persistConfirmedBatch } from "@/lib/vehicles/excel";
import { normalizePartNumber } from "@/lib/vessels/part";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "ورود الزامی است." } }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const batchId = String(form?.get("batchId") ?? "");
  const file = form?.get("file");
  if (!batchId || !file || typeof file === "string" || typeof file.arrayBuffer !== "function" || file.size > MAX_IMPORT_BYTES)
    return Response.json({ error: { code: "INVALID_REQUEST", message: "پیش‌نمایش نامعتبر است." } }, { status: 400 });
  try {
    const cookieName = `vehicle_import_${batchId}`;
    const jar = await cookies();
    const token = jar.get(cookieName)?.value ?? null;
    const exists = await query("SELECT 1 FROM vehicle_import_batches WHERE id=$1 AND uploaded_by_id=$2", [batchId, employee.id]);
    if (!exists.rowCount) {
      if (!token) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid", 400);
      const vesselName = String(form?.get("vesselName") ?? "").trim();
      const costCurrency = String(form?.get("costCurrency") ?? "").trim().toUpperCase();
      let partNumber: string | null;
      try { partNumber = normalizePartNumber(form?.get("partNumber")); }
      catch { throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview metadata invalid", 400); }
      if (!vesselName || vesselName.length > 160 || !/^[A-Z]{3}$/.test(costCurrency))
        throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview metadata invalid", 400);
      const rows = await parseWorkbook(Buffer.from(await file.arrayBuffer()));
      await persistConfirmedBatch(typeof file.name === "string" ? file.name : "import.xlsx", employee.id, rows, vesselName, costCurrency, partNumber, batchId, token);
    }
    const result = await confirmImport(batchId, token, employee.id);
    if (!result.processing) jar.delete(cookieName);
    return Response.json({ data: result });
  } catch (error) {
    if (error instanceof ImportWorkflowError)
      return Response.json({ error: { code: error.code, message: error.code === "BATCH_NOT_FOUND" ? "پیش‌نمایش پیدا نشد." : "پیش‌نمایش نامعتبر یا منقضی شده است." } }, { status: error.status });
    console.error("Vehicle import confirmation failed", error);
    return Response.json({ error: { code: "IMPORT_FAILED", message: "تأیید ورود گروهی با خطا روبه‌رو شد. دوباره تلاش کنید." } }, { status: 500 });
  }
}
