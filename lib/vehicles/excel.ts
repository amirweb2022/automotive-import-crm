import ExcelJS from "exceljs";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { vehicleInputSchema, type VehicleInput } from "./validation";
import { DuplicateVinError, vehicleService } from "./service";

export const MAX_IMPORT_BYTES = Number(process.env.VEHICLE_IMPORT_MAX_BYTES ?? 5 * 1024 * 1024);
export const MAX_IMPORT_ROWS = Number(process.env.VEHICLE_IMPORT_MAX_ROWS ?? 500);
export const HEADERS = ["شماره شاسی (VIN) *", "سازنده / برند *", "مدل *", "سال ساخت *", "رنگ بدنه", "یادداشت"] as const;
export type Classification = "VALID" | "INVALID" | "DUPLICATE_IN_FILE" | "DUPLICATE_IN_DATABASE";
export type ImportRow = { excelRowNumber: number; vin: string | null; vehicle: VehicleInput | null; classification: Classification; errors: Record<string, string[]> };

export async function createTemplate() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("خودروها", { views: [{ rightToLeft: true }] });
  sheet.addRow([...HEADERS]);
  sheet.getRow(1).font = { bold: true };
  sheet.columns = [{ width: 25 }, { width: 24 }, { width: 22 }, { width: 16 }, { width: 20 }, { width: 40 }];
  sheet.getColumn(1).numFmt = "@";
  sheet.addRow(["1HGCM82633A004352", "هوندا", "آکورد", 2020, "سفید", "نمونه؛ حذف شود"]);
  sheet.getCell("A2").numFmt = "@";
  const instructions = workbook.addWorksheet("راهنما", { views: [{ rightToLeft: true }] });
  instructions.addRows([["راهنمای ورود گروهی خودرو"], ["ردیف اول و عنوان ستون‌ها را تغییر ندهید."], ["ستون‌های دارای * الزامی هستند."], ["شماره شاسی باید دقیقاً ۱۷ نویسه باشد و به‌صورت متن وارد شود."], ["ردیف نمونه را پیش از بارگذاری حذف کنید."], ["مشتری و شناسه‌های داخلی در این فایل وارد نمی‌شوند."], ["فقط فایل XLSX پشتیبانی می‌شود."]]);
  instructions.getColumn(1).width = 100;
  instructions.getRow(1).font = { bold: true, size: 14 };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function text(cell: ExcelJS.Cell): string | number | null {
  if (cell.type === ExcelJS.ValueType.Formula || cell.type === ExcelJS.ValueType.Hyperlink || cell.type === ExcelJS.ValueType.RichText) throw new Error("فرمول یا نوع سلول پشتیبانی‌نشده است.");
  const value = cell.value;
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") return typeof value === "string" ? value.normalize("NFKC").trim() : value;
  throw new Error("نوع سلول پشتیبانی‌نشده است.");
}

export async function parseWorkbook(buffer: Uint8Array): Promise<ImportRow[]> {
  if (!buffer.length) throw new Error("فایل خالی است.");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  if (workbook.worksheets.length !== 1 || workbook.worksheets[0].name !== "خودروها") throw new Error("ساختار برگه فایل معتبر نیست.");
  const sheet = workbook.worksheets[0];
  if (sheet.columnCount > HEADERS.length || sheet.rowCount < 2 || sheet.rowCount > MAX_IMPORT_ROWS + 1) throw new Error("تعداد ستون‌ها یا ردیف‌های فایل مجاز نیست.");
  const headers = sheet.getRow(1).values as (string | undefined)[];
  const actual = headers.slice(1, HEADERS.length + 1).map((h) => String(h ?? "").normalize("NFKC").trim());
  if (HEADERS.some((header, index) => actual[index] !== header)) throw new Error("ستون‌های فایل با الگوی رسمی مطابقت ندارند.");
  const rows: ImportRow[] = [];
  for (let rowNo = 2; rowNo <= sheet.rowCount; rowNo++) {
    const row = sheet.getRow(rowNo);
    if (row.cellCount > HEADERS.length) throw new Error(`ردیف ${rowNo}: ستون اضافی پشتیبانی نمی‌شود.`);
    let values: (string | number | null)[];
    try { values = HEADERS.map((_, index) => text(row.getCell(index + 1))); }
    catch (error) { rows.push({ excelRowNumber: rowNo, vin: null, vehicle: null, classification: "INVALID", errors: { row: [(error as Error).message] } }); continue; }
    if (values.every((value) => value === null || value === "")) continue;
    const rawVin = values[0];
    const vin = typeof rawVin === "string" ? rawVin : rawVin === null ? null : String(rawVin);
    const input = { vin: rawVin, manufacturer: values[1], model: values[2], modelYear: values[3], exteriorColor: values[4] ?? undefined, notes: values[5] ?? undefined };
    const parsed = vehicleInputSchema.safeParse(input);
    rows.push({ excelRowNumber: rowNo, vin, vehicle: parsed.success ? parsed.data : null, classification: parsed.success ? "VALID" : "INVALID", errors: parsed.success ? {} : parsed.error.issues.reduce<Record<string, string[]>>((out, issue) => { const key = String(issue.path[0] ?? "row"); (out[key] ??= []).push(issue.message); return out; }, {}) });
  }
  if (!rows.length) throw new Error("فایل هیچ ردیف داده‌ای ندارد.");
  const counts = new Map<string, number>();
  for (const row of rows) if (row.vin && row.vehicle) counts.set(row.vehicle.vin, (counts.get(row.vehicle.vin) ?? 0) + 1);
  for (const row of rows) if (row.vehicle && (counts.get(row.vehicle.vin) ?? 0) > 1) { row.classification = "DUPLICATE_IN_FILE"; row.errors = { ...row.errors, vin: ["شماره شاسی در فایل تکراری است."] }; }
  const vins = rows.flatMap((row) => row.vehicle?.vin ? [row.vehicle.vin] : []);
  const existing = new Set((await prisma.vehicle.findMany({ where: { vin: { in: [...new Set(vins)] } }, select: { vin: true } })).map((vehicle) => vehicle.vin));
  for (const row of rows) if (row.classification === "VALID" && row.vehicle && existing.has(row.vehicle.vin)) { row.classification = "DUPLICATE_IN_DATABASE"; row.errors = { vin: ["خودرویی با این شماره شاسی قبلاً ثبت شده است."] }; }
  return rows;
}

export async function savePreview(filename: string, employeeId: string, rows: ImportRow[]) {
  const token = randomBytes(32).toString("base64url");
  const batch = await prisma.vehicleImportBatch.create({ data: { filename: filename.slice(0, 255), uploadedById: employeeId, totalRows: rows.length, previewTokenHash: createHash("sha256").update(token).digest("hex"), rows: { create: rows.map((row) => ({ excelRowNumber: row.excelRowNumber, vin: row.vin, ...(row.vehicle ? { vehicleData: { ...row.vehicle } } : {}), classification: row.classification, errors: row.errors })) } } });
  return { batchId: batch.id, previewToken: token };
}

export async function confirmImport(batchId: string, token: string | null, employeeId: string) {
  const batch = await prisma.vehicleImportBatch.findFirst({ where: { id: batchId, uploadedById: employeeId } });
  if (!batch) throw new Error("Import batch not found");
  if (batch.status === "COMPLETED") return { alreadyProcessed: true, imported: batch.importedRows, rejected: batch.rejectedRows } as const;
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 10 * 60_000);
  const recoveryAllowed = !token && batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt < staleBefore);
  if (!recoveryAllowed && (!token || batch.previewTokenHash !== createHash("sha256").update(token).digest("hex"))) throw new Error("Preview token invalid or expired");
  const hash = batch.previewTokenHash;
  if (!hash) throw new Error("Preview token missing");
  const claimed = await prisma.vehicleImportBatch.updateMany({ where: { id: batchId, uploadedById: employeeId, previewTokenHash: hash, OR: [{ status: "PREVIEWED" }, { status: "PROCESSING", processingStartedAt: { lt: staleBefore } }, { status: "PROCESSING", processingStartedAt: null }] }, data: { status: "PROCESSING", confirmedAt: batch.confirmedAt ?? now, processingStartedAt: now } });
  if (claimed.count !== 1) {
    const latest = await prisma.vehicleImportBatch.findUniqueOrThrow({ where: { id: batchId } });
    return { alreadyProcessed: latest.status === "COMPLETED", processing: latest.status === "PROCESSING", imported: latest.importedRows, rejected: latest.rejectedRows } as const;
  }

  // Claiming a batch is atomic; each pending row is then its own transaction.
  // A crash leaves PROCESSING plus PENDING rows, which a retry can safely resume.
  const pending = await prisma.vehicleImportRow.findMany({ where: { batchId, outcome: "PENDING", classification: "VALID" }, orderBy: { excelRowNumber: "asc" } });
  for (const row of pending) {
    await prisma.vehicleImportBatch.updateMany({ where: { id: batchId, status: "PROCESSING" }, data: { processingStartedAt: new Date() } });
    const parsed = vehicleInputSchema.safeParse(row.vehicleData);
    if (!parsed.success) {
      await prisma.vehicleImportRow.update({ where: { id: row.id }, data: { outcome: "REJECTED", classification: "INVALID", errors: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })) } });
      continue;
    }
    try {
      await prisma.$transaction(async (tx) => {
        const rowClaim = await tx.vehicleImportRow.updateMany({ where: { id: row.id, outcome: "PENDING" }, data: { outcome: "PROCESSING" } });
        if (rowClaim.count !== 1) return;
        const vehicle = await vehicleService.createWithin(tx, parsed.data);
        const saved = await tx.vehicleImportRow.updateMany({ where: { id: row.id, outcome: "PROCESSING" }, data: { outcome: "IMPORTED", vehicleId: vehicle.id } });
        if (saved.count !== 1) throw new Error("Import row claim was lost");
      });
    } catch (error) {
      if (error instanceof DuplicateVinError) {
        await prisma.vehicleImportRow.updateMany({ where: { id: row.id, outcome: { in: ["PENDING", "PROCESSING"] } }, data: { outcome: "REJECTED", classification: "DUPLICATE_IN_DATABASE", errors: { vin: ["خودرویی با این شماره شاسی قبلاً ثبت شده است."] } } });
        continue;
      }
      // The row transaction rolls back before recording this failure separately.
      await prisma.vehicleImportRow.updateMany({ where: { id: row.id, outcome: { in: ["PENDING", "PROCESSING"] } }, data: { outcome: "REJECTED", errors: { row: ["ثبت ردیف ناموفق بود؛ برای جزئیات با مدیر سامانه تماس بگیرید."] } } });
    }
  }
  const totals = await prisma.$transaction(async (tx) => {
    await tx.vehicleImportRow.updateMany({ where: { batchId, outcome: "PENDING" }, data: { outcome: "REJECTED", errors: { row: ["این ردیف برای ورود انتخاب نشده است."] } } });
    const results = await tx.vehicleImportRow.groupBy({ by: ["outcome"], where: { batchId }, _count: { _all: true } });
    const imported = results.find((result) => result.outcome === "IMPORTED")?._count._all ?? 0;
    const rejected = batch.totalRows - imported;
    const finalized = await tx.vehicleImportBatch.updateMany({ where: { id: batchId, uploadedById: employeeId, status: "PROCESSING" }, data: { importedRows: imported, rejectedRows: rejected, status: "COMPLETED", previewTokenHash: null, processingStartedAt: null } });
    if (finalized.count !== 1) throw new Error("Import batch finalization failed");
    return { imported, rejected };
  });
  const { imported, rejected } = totals;
  return { alreadyProcessed: false, imported, rejected } as const;
}
