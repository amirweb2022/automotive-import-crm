import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { MAX_IMPORT_BYTES, parseWorkbook, savePreview, type ImportRow } from "@/lib/vehicles/excel";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const employee = await getCurrentEmployee();
  if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_IMPORT_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "حجم فایل از حد مجاز بیشتر است." } }, { status: 413 });
  let filename: string;
  let rows: ImportRow[];
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx") || file.size > MAX_IMPORT_BYTES) return Response.json({ error: { code: "INVALID_FILE", message: "فقط فایل XLSX تا ۵ مگابایت مجاز است." } }, { status: 400 });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length > MAX_IMPORT_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "حجم فایل از حد مجاز بیشتر است." } }, { status: 413 });
    rows = await parseWorkbook(bytes);
    filename = file.name;
  } catch (error) {
    console.error("Vehicle import workbook preview failed", error);
    return Response.json({ error: { code: "INVALID_WORKBOOK", message: "ساختار فایل با الگوی ورود خودرو سازگار نیست. فایل را بررسی کنید." } }, { status: 400 });
  }

  try {
    const receipt = await savePreview(filename, employee.id, rows);
    (await cookies()).set(`vehicle_import_${receipt.batchId}`, receipt.previewToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/vehicles/import/confirm", maxAge: 60 * 30 });
    return Response.json({ data: { batchId: receipt.batchId, rows, totalRows: rows.length, validRows: rows.filter((r) => r.classification === "VALID").length, invalidRows: rows.filter((r) => r.classification === "INVALID").length } });
  } catch (error) {
    console.error("Vehicle import preview persistence failed", error);
    return Response.json({ error: { code: "IMPORT_PREVIEW_FAILED", message: "ثبت پیش‌نمایش انجام نشد. دوباره تلاش کنید." } }, { status: 500 });
  }
}
