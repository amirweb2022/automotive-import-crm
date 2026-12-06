import { getCurrentEmployee } from "@/lib/auth";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { newId } from "@/lib/db";
import { MAX_IMPORT_BYTES, parseWorkbook } from "@/lib/vehicles/excel";
import { normalizePartNumber } from "@/lib/vessels/part";
export const runtime = "nodejs";
export async function POST(request: Request) {
 const employee = await getCurrentEmployee();
 if (!employee) return Response.json({ error: { code: "UNAUTHORIZED", message: "ورود الزامی است." } }, { status: 401 });
 const length = Number(request.headers.get("content-length") ?? 0);
 if (length > MAX_IMPORT_BYTES) return Response.json({ error: { code: "FILE_TOO_LARGE", message: "حجم فایل بیش از حد مجاز است." } }, { status: 413 });
 let form: FormData; let file: File;
 try {
  form = await request.formData(); const candidate = form.get("file");
  if (!(candidate instanceof File) || !candidate.name.toLowerCase().endsWith(".xlsx") || candidate.size > MAX_IMPORT_BYTES) return Response.json({ error: { code: "INVALID_FILE", message: "فقط فایل XLSX تا ۵ مگابایت پذیرفته می‌شود." } }, { status: 400 });
  file = candidate;
 } catch { return Response.json({ error: { code: "INVALID_FILE", message: "فایل معتبر نیست." } }, { status: 400 }); }
 const vesselName = String(form.get("vesselName") ?? "").trim();
 const costCurrency = String(form.get("costCurrency") ?? "").trim().toUpperCase();
 let partNumber: string | null;
 try { partNumber = normalizePartNumber(form.get("partNumber")); }
 catch (error) { return Response.json({ error: { code: "INVALID_PART", message: error instanceof Error ? error.message : "شماره پارت معتبر نیست." } }, { status: 400 }); }
 if (!vesselName || vesselName.length > 160) return Response.json({ error: { code: "INVALID_VESSEL", message: "نام شناور را وارد کنید." } }, { status: 400 });
 if (!/^[A-Z]{3}$/.test(costCurrency)) return Response.json({ error: { code: "INVALID_CURRENCY", message: "واحد پول سه‌حرفی را انتخاب کنید." } }, { status: 400 });
 let rows;
 try { rows = await parseWorkbook(Buffer.from(await file.arrayBuffer())); }
 catch (error) { console.error("Persian manifest parse failed", error); return Response.json({ error: { code: "INVALID_WORKBOOK", message: "ساختار برگه فارسی فایل معتبر نیست." } }, { status: 400 }); }
 const batchId = newId();
 const previewToken = randomBytes(32).toString("base64url");
 (await cookies()).set(`vehicle_import_${batchId}`, previewToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/vehicles/import/confirm", maxAge: 60 * 30 });
 return Response.json({ data: { batchId, vesselName, partNumber, costCurrency, filename: file.name, rows, totalRows: rows.length, importableRows: rows.filter(row => row.classification === "VALID").length, skippedRows: rows.filter(row => row.classification === "DUPLICATE_IN_FILE").length } });
}
