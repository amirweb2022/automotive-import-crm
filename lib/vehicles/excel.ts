import ExcelJS from "exceljs";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { vehicleInputSchema, type VehicleInput } from "./validation";
import { vehicleService } from "./service";
import { customerInputSchema, normalizePhone } from "@/lib/customers/validation";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";

export const MAX_IMPORT_BYTES = Number(process.env.VEHICLE_IMPORT_MAX_BYTES ?? 5 * 1024 * 1024);
export const MAX_IMPORT_ROWS = Number(process.env.VEHICLE_IMPORT_MAX_ROWS ?? 500);
export const IMPORT_PROCESSING_STALE_MS = 2 * 60_000;
export const HEADERS = ["\u0631\u062f\u06cc\u0641","\u0646\u0627\u0645 \u062e\u0648\u062f\u0631\u0648","\u0634\u0645\u0627\u0631\u0647 \u0634\u0627\u0633\u06cc","\u0634\u0645\u0627\u0631\u0647 \u062a\u0644\u0641\u0646","\u0646\u0627\u0645 \u0645\u0634\u062a\u0631\u06cc","\u0633\u0627\u0644 \u0633\u0627\u062e\u062a","\u0631\u0646\u06af","\u062a\u0627\u0631\u06cc\u062e \u0648\u0631\u0648\u062f \u0628\u0647 \u0628\u0646\u062f\u0631 (\u0634\u0645\u0633\u06cc)","\u0647\u0632\u06cc\u0646\u0647 \u0631\u06cc\u06a9\u0627\u0648\u0631\u06cc","\u0645\u0642\u0635\u062f","\u0647\u0632\u06cc\u0646\u0647 \u062d\u0645\u0644"] as const;
export type Classification = "VALID" | "INVALID" | "DUPLICATE_IN_FILE" | "DUPLICATE_IN_DATABASE";
export type ImportRow = { excelRowNumber: number; chassisSuffix: string | null; vehicle: VehicleInput | null; sourceValues?: unknown[]; importData?: Record<string, unknown>; classification: Classification; errors: Record<string, string[]> };

export class ImportWorkflowError extends Error {
  constructor(public code: "BATCH_NOT_FOUND" | "PREVIEW_TOKEN_INVALID" | "INVALID_RESOLUTION", message: string, public status: number) {
    super(message);
  }
}

function jalaliDateToGregorian(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const match = String(value).normalize("NFKC").replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 1632)).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  const target = match.slice(1).map(Number);
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { calendar: "persian", numberingSystem: "latn", timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });
  const start = Date.UTC(target[0] + 621, 0, 1);
  for (let day = -100; day < 400; day++) {
    const date = new Date(start + day * 86_400_000);
    const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, Number(part.value)]));
    if (parts.year === target[0] && parts.month === target[1] && parts.day === target[2]) return date;
  }
  return null;
}

export async function createTemplate() {
 const workbook = new ExcelJS.Workbook();
 const sheet = workbook.addWorksheet("\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627", { views: [{ rightToLeft: true }] });
 sheet.addRow([...HEADERS]); sheet.getRow(1).font = { bold: true };
 sheet.columns = HEADERS.map(() => ({ width: 22 }));
 sheet.addRow([1, "نمونه خودرو", "000001", "", "مشتری نمونه", "1404", "سفید", "", "", "", ""]);
 sheet.getCell("C2").numFmt = "@";
 return Buffer.from(await workbook.xlsx.writeBuffer());
}

function text(cell: ExcelJS.Cell): string | number | Date | null {
  const value = cell.value;
  if (value === null || value === undefined) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number") return typeof value === "string" ? value.normalize("NFKC").trim() : value;
  if (typeof value === "object" && "formula" in value) return typeof value.result === "string" || typeof value.result === "number" ? value.result : null;
  if (typeof value === "object" && "text" in value && typeof value.text === "string") return value.text;
  if (typeof value === "object" && "richText" in value && Array.isArray(value.richText)) return value.richText.map(part => part.text).join("");
  return null;
}

export async function parseWorkbook(buffer: Uint8Array): Promise<ImportRow[]> {
  if (!buffer.length) throw new Error("Empty workbook");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet = workbook.getWorksheet("\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627");
  if (!sheet) throw new Error("Persian vehicle sheet is missing");
  if (sheet.rowCount < 2 || sheet.rowCount > MAX_IMPORT_ROWS + 1 || sheet.columnCount > HEADERS.length) throw new Error("Invalid row or column count");
  const headers = (sheet.getRow(1).values as (string | undefined)[]).slice(1, HEADERS.length + 1).map(value => String(value ?? "").normalize("NFKC").trim());
  if (HEADERS.some((header, index) => headers[index] !== header)) throw new Error("Persian manifest columns do not match");
  const rows: ImportRow[] = [];
  const seenChassis = new Set<string>();
  for (let rowNo = 2; rowNo <= sheet.rowCount; rowNo++) {
    const row = sheet.getRow(rowNo);
    let values: (string | number | Date | null)[];
    try { values = HEADERS.map((_, index) => text(row.getCell(index + 1))); }
    catch (error) { rows.push({ excelRowNumber: rowNo, chassisSuffix: null, vehicle: null, classification: "INVALID", errors: { row: [(error as Error).message] } }); continue; }
    if (values.every(value => value === null || value === "")) continue;
    const chassis = String(values[2] ?? "").normalize("NFKC").replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/\s/g, "");
    const normalizedDigits = chassis.replace(/\D/g, "");
    const suffix = /^\d{6}$/.test(chassis) ? chassis : /^[A-Z0-9]{17}$/i.test(chassis) && normalizedDigits.length >= 6 ? normalizedDigits.slice(-6) : "";
    const yearValue = values[5] === null || values[5] === "" ? null : Number(values[5]);
    const year = yearValue !== null && Number.isInteger(yearValue) && yearValue >= 1886 && yearValue <= new Date().getFullYear() + 1 ? yearValue : null;
    const carName = String(values[1] ?? "").trim().slice(0, 100);
    const vehicle: VehicleInput | null = suffix ? { chassisSuffix: suffix, manufacturer: null, model: carName || null, modelYear: year, exteriorColor: typeof values[6] === "string" ? values[6].slice(0, 60) || null : null, notes: null } : null;
    const recovery = values[8] === null || values[8] === "" ? null : String(values[8]).trim();
    let destination = values[9] === null || values[9] === "" ? null : String(values[9]).trim();
    let shipping = values[10] === null || values[10] === "" ? null : String(values[10]).trim();
    // Some source exports place a textual destination under the final cost header.
    // Preserve it as destination; never treat that text as a financial amount.
    if (!destination && shipping && !/^[\d\u06F0-\u06F9\u0660-\u0669]+(?:[.,/][\d\u06F0-\u06F9\u0660-\u0669]+)*$/.test(shipping)) { destination = shipping; shipping = null; }
    const customerName = String(values[4] ?? "").trim();
    const duplicate = Boolean(suffix && seenChassis.has(suffix));
    if (suffix) seenChassis.add(suffix);
    const valid = Boolean(suffix);
    rows.push({ excelRowNumber: rowNo, chassisSuffix: suffix || null, vehicle, sourceValues: values.map(value => value instanceof Date ? value.toISOString() : value), importData: { sourceRow: values[0], sourceValues: values.map(value => value instanceof Date ? value.toISOString() : value), chassis, customerName, phone: values[3] ? String(values[3]) : null, entryDateJalali: values[7], recoveryCost: recovery, destination, shippingCost: shipping }, classification: duplicate && valid ? "DUPLICATE_IN_FILE" : valid ? "VALID" : "INVALID", errors: valid ? {} : { chassis: ["شماره شاسی باید شش رقم داشته باشد؛ برای شناسه ۱۷ نویسه‌ای، شش رقم پایانیِ عددی استخراج می‌شود."] } });
  }
  if (!rows.length) throw new Error("No data rows found");
  return rows;
}

export async function savePreview(filename: string, employeeId: string, rows: ImportRow[], vesselName = "نامشخص", costCurrency: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const suffixes = [...new Set(rows.flatMap(row => row.chassisSuffix ? [row.chassisSuffix] : []))];
  const existing = await prisma.vehicle.findMany({ where: { vin: { in: suffixes } }, select: { vin: true } });
  const existingSuffixes = new Set(existing.map(vehicle => vehicle.vin));
  const auditedRows = rows.map(row => row.classification === "VALID" && row.chassisSuffix && existingSuffixes.has(row.chassisSuffix)
    ? { ...row, classification: "DUPLICATE_IN_DATABASE" as const, errors: { chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] } }
    : row);
  const batch = await prisma.vehicleImportBatch.create({ data: { filename: filename.slice(0, 255), vesselName, costCurrency, uploadedById: employeeId, totalRows: auditedRows.length, previewTokenHash: createHash("sha256").update(token).digest("hex"), rows: { create: auditedRows.map(row => ({ excelRowNumber: row.excelRowNumber, vin: row.chassisSuffix, ...(row.vehicle ? { vehicleData: { ...row.vehicle } } : {}), ...(row.importData ? { importData: row.importData as Prisma.InputJsonValue } : {}), classification: row.classification, errors: row.errors })) } }, include: { rows: { orderBy: { excelRowNumber: "asc" } } } });
  return { batchId: batch.id, previewToken: token, rows: batch.rows.map((saved, index) => ({ ...saved, chassisSuffix: saved.vin, vehicle: auditedRows[index].vehicle, sourceValues: auditedRows[index].sourceValues, importData: auditedRows[index].importData })) };
}
export async function confirmImport(batchId: string, token: string | null, employeeId: string) {
  const batch = await prisma.vehicleImportBatch.findFirst({ where: { id: batchId, uploadedById: employeeId } });
  if (!batch) throw new ImportWorkflowError("BATCH_NOT_FOUND", "Import batch not found", 404);
  if (batch.status === "COMPLETED") return { alreadyProcessed: true, imported: batch.importedRows, skipped: batch.skippedRows, failed: batch.failedRows, rejected: batch.rejectedRows } as const;
  const now = new Date();
  const staleBefore = new Date(now.getTime() - IMPORT_PROCESSING_STALE_MS);
  const recoveryAllowed = !token && batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt < staleBefore);
  if (!recoveryAllowed && (!token || batch.previewTokenHash !== createHash("sha256").update(token).digest("hex"))) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid or expired", 400);
  const hash = batch.previewTokenHash;
  if (!hash) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token missing", 400);
  if (batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt >= staleBefore)) {
    return { alreadyProcessed: false, processing: true, imported: batch.importedRows, skipped: batch.skippedRows, failed: batch.failedRows, rejected: batch.rejectedRows } as const;
  }
  const claimed = await prisma.vehicleImportBatch.updateMany({ where: { id: batchId, uploadedById: employeeId, previewTokenHash: hash, OR: [{ status: "PREVIEWED" }, { status: "PROCESSING", processingStartedAt: { lt: staleBefore } }, { status: "PROCESSING", processingStartedAt: null }] }, data: { status: "PROCESSING", confirmedAt: batch.confirmedAt ?? now, processingStartedAt: now } });
  if (claimed.count !== 1) {
    const latest = await prisma.vehicleImportBatch.findUniqueOrThrow({ where: { id: batchId } });
    return { alreadyProcessed: latest.status === "COMPLETED", processing: latest.status === "PROCESSING", imported: latest.importedRows, skipped: latest.skippedRows, failed: latest.failedRows, rejected: latest.rejectedRows } as const;
  }

  // A replayed or duplicate-only import must not leave an unassigned vessel card behind.
  const pending = await prisma.vehicleImportRow.findMany({ where: { batchId, outcome: "PENDING", classification: "VALID" }, orderBy: { excelRowNumber: "asc" } });
  let vesselShipmentId = batch.vesselShipmentId;
  if (vesselShipmentId === null && pending.length > 0) {
    vesselShipmentId = await prisma.$transaction(async tx => {
      const vessel = await tx.vesselShipment.create({ data: { identifier: await nextTransportIdentifier(tx, "vesselShipment"), vesselName: batch.vesselName, createdById: employeeId } });
      await tx.vesselShipmentStatusHistory.create({ data: { vesselShipmentId: vessel.id, toStatus: "PREPARING", actorId: employeeId } });
      await tx.vehicleImportBatch.update({ where: { id: batchId }, data: { vesselShipmentId: vessel.id } });
      return vessel.id;
    });
  }

  // Claiming a batch is atomic; each pending row is then its own transaction.
  // A crash leaves PROCESSING plus PENDING rows, which a retry can safely resume.
  const resolvedCustomers = new Map<string, string>();
  for (const row of pending) {
    const details = row.importData && typeof row.importData === "object" ? row.importData as Record<string, unknown> : {};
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
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${parsed.data.chassisSuffix}, 0))`;
        const existingVehicle = await tx.vehicle.findFirst({ where: { vin: parsed.data.chassisSuffix }, select: { id: true } });
        if (existingVehicle) {
          await tx.vehicleImportRow.updateMany({ where: { id: row.id, outcome: "PROCESSING" }, data: { classification: "DUPLICATE_IN_DATABASE", outcome: "REJECTED", errors: { chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] } } });
          return;
        }
        const vehicle = await vehicleService.createWithin(tx, parsed.data);
        if (row.importData && String(details.customerName ?? "").trim()) {
          const rawPhone = typeof details.phone === "string" && details.phone.trim() ? details.phone.slice(0, 40) : null;
          const customerName = String(details.customerName ?? "").trim().slice(0, 200);
          let customerInput = customerInputSchema.safeParse({ type: "INDIVIDUAL", displayName: customerName, phone: rawPhone });
          if (!customerInput.success && rawPhone) customerInput = customerInputSchema.safeParse({ type: "INDIVIDUAL", displayName: customerName, phone: null });
          if (!customerInput.success) throw new Error("Unable to identify customer from imported row");
          const phone = customerInput.data.phone ?? null;
          const normalizeName = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fa-IR");
          const existingCustomers = await tx.customer.findMany();
          let customer = existingCustomers.find(candidate => normalizeName(candidate.displayName) === normalizeName(customerInput.data.displayName) && (!phone || normalizePhone(candidate.phone ?? "") === normalizePhone(phone))) ?? null;
          if (!phone) {
            const name = customerInput.data.displayName;
            customer = customer ?? (resolvedCustomers.has(name) ? await tx.customer.findUnique({ where: { id: resolvedCustomers.get(name)! } }) : null);
          }
          if (!customer) customer = await tx.customer.create({ data: { type: "INDIVIDUAL", displayName: customerInput.data.displayName, phone, trackingToken: randomBytes(32).toString("base64url"), identifier: await nextTransportIdentifier(tx, "customer"), registrationNumber: null, contactPerson: null } });
          if (!phone) {
            resolvedCustomers.set(customerInput.data.displayName, customer.id);
          }
          await tx.vehicleCustomerRelationship.create({ data: { vehicleId: vehicle.id, customerId: customer.id, createdById: employeeId } });
        }
        if (row.importData) {
          const shipment = await tx.shipmentCase.create({ data: { vehicleId: vehicle.id, vehicleAssignedById: employeeId, identifier: await nextTransportIdentifier(tx, "shipmentCase"), status: "RECEIVED_IN_DUBAI", destination: typeof details.destination === "string" ? details.destination : null, portEntryAt: jalaliDateToGregorian(details.entryDateJalali) } });
          await tx.shipmentStatusHistory.create({ data: { shipmentCaseId: shipment.id, toStatus: "RECEIVED_IN_DUBAI", actorId: employeeId, reason: "Created from Persian manifest import" } });
          await tx.vesselShipmentCaseAssignment.create({ data: { vesselShipmentId: vesselShipmentId!, shipmentCaseId: shipment.id, assignedById: employeeId } });
        }
        const incurredAt = jalaliDateToGregorian(details.entryDateJalali);
        if (batch.costCurrency) {
          for (const [key, categoryName] of [["recoveryCost", "Recovery"], ["shippingCost", "Shipping"]] as const) {
            const rawAmount = details[key];
            if (typeof rawAmount !== "string" || !rawAmount) continue;
            let amount = rawAmount.normalize("NFKC").replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 1632)).trim();
            if (/^\d{1,3}(?:[,/]\d{3})+$/.test(amount)) amount = amount.replace(/[,/]/g, "");
            if (!/^\d+(?:\.\d{1,4})?$/.test(amount)) continue;
            const category = await tx.costCategory.upsert({ where: { name: categoryName }, create: { name: categoryName, sortOrder: categoryName === "Recovery" ? 10 : 20 }, update: {} });
            await tx.vehicleCost.create({ data: { identifier: await nextTransportIdentifier(tx, "cost"), vehicleId: vehicle.id, categoryId: category.id, description: categoryName, amount: new Prisma.Decimal(amount), currency: batch.costCurrency, incurredAt: incurredAt ?? new Date(), createdById: employeeId, creationIdempotencyKey: `import:${row.id}:${key}` } });
          }
        }
        const saved = await tx.vehicleImportRow.updateMany({ where: { id: row.id, outcome: "PROCESSING" }, data: { outcome: "IMPORTED", vehicleId: vehicle.id } });
        if (saved.count !== 1) throw new Error("Import row claim was lost");
      }, { maxWait: 10_000, timeout: 30_000 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && row.vin) {
        const existing = await prisma.vehicle.findFirst({ where: { vin: row.vin }, select: { id: true } });
        if (existing) {
          await prisma.vehicleImportRow.updateMany({ where: { id: row.id, outcome: { in: ["PENDING", "PROCESSING"] } }, data: { classification: "DUPLICATE_IN_DATABASE", outcome: "REJECTED", errors: { chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] } } });
          continue;
        }
      }
      try { await prisma.vehicleImportBatch.updateMany({ where: { id: batchId, status: "PROCESSING" }, data: { processingStartedAt: new Date(0) } }); }
      catch (recoveryError) { console.error("Could not make failed vehicle import immediately recoverable", recoveryError); }
      throw error;
    }
  }
  const totals = await prisma.$transaction(async (tx) => {
    await tx.vehicleImportRow.updateMany({ where: { batchId, outcome: "PENDING", classification: { in: ["INVALID", "DUPLICATE_IN_FILE", "DUPLICATE_IN_DATABASE"] } }, data: { outcome: "REJECTED" } });
    const results = await tx.vehicleImportRow.groupBy({ by: ["outcome", "classification"], where: { batchId }, _count: { _all: true } });
    const imported = results.filter(result => result.outcome === "IMPORTED").reduce((sum, result) => sum + result._count._all, 0);
    const rejected = batch.totalRows - imported;
    const skipped = results.filter(result => result.outcome === "REJECTED" && (result.classification === "DUPLICATE_IN_FILE" || result.classification === "DUPLICATE_IN_DATABASE")).reduce((sum, result) => sum + result._count._all, 0);
    const failed = rejected - skipped;
    const finalized = await tx.vehicleImportBatch.updateMany({ where: { id: batchId, uploadedById: employeeId, status: "PROCESSING" }, data: { importedRows: imported, skippedRows: skipped, failedRows: failed, rejectedRows: rejected, status: "COMPLETED", previewTokenHash: null, processingStartedAt: null } });
    if (finalized.count !== 1) throw new Error("Import batch finalization failed");
    return { imported, skipped, failed, rejected };
  });
  const { imported, rejected } = totals;
  return { alreadyProcessed: false, imported, skipped: totals.skipped, failed: totals.failed, rejected } as const;
}
