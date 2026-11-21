import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { MAX_IMPORT_BYTES, parseWorkbook, savePreview } from "@/lib/vehicles/excel";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_IMPORT_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "حجم فایل از حد مجاز بیشتر است." } }, { status: 413 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx") || file.size > MAX_IMPORT_BYTES) return Response.json({ error: { code: "INVALID_FILE", message: "فقط فایل XLSX تا ۵ مگابایت مجاز است." } }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length > MAX_IMPORT_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "حجم فایل از حد مجاز بیشتر است." } }, { status: 413 });
    const rows = await parseWorkbook(bytes);
    const receipt = await savePreview(file.name, employee.id, rows);
    (await cookies()).set(`vehicle_import_${receipt.batchId}`, receipt.previewToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/vehicles/import/confirm", maxAge: 60 * 30 });
    return Response.json({ data: { batchId: receipt.batchId, rows, totalRows: rows.length, validRows: rows.filter((r) => r.classification === "VALID").length, invalidRows: rows.filter((r) => r.classification === "INVALID").length, duplicateRows: rows.filter((r) => r.classification.startsWith("DUPLICATE_")).length } });
  } catch (error) { return Response.json({ error: { code: "INVALID_WORKBOOK", message: error instanceof Error ? error.message : "فایل قابل پردازش نیست." } }, { status: 400 }); }
}
