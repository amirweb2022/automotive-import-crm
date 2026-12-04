import ExcelJS from "exceljs";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { vehicleInputSchema, type VehicleInput } from "./validation";
import { vehicleService } from "./service";
import { customerInputSchema } from "@/lib/customers/validation";
import { customerService } from "@/lib/customers/service";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";

export const MAX_IMPORT_BYTES = Number(process.env.VEHICLE_IMPORT_MAX_BYTES ?? 5 * 1024 * 1024);
export const MAX_IMPORT_ROWS = Number(process.env.VEHICLE_IMPORT_MAX_ROWS ?? 500);
export const HEADERS = ["\u0631\u062f\u06cc\u0641","\u0646\u0627\u0645 \u062e\u0648\u062f\u0631\u0648","\u0634\u0645\u0627\u0631\u0647 \u0634\u0627\u0633\u06cc","\u0634\u0645\u0627\u0631\u0647 \u062a\u0644\u0641\u0646","\u0646\u0627\u0645 \u0645\u0634\u062a\u0631\u06cc","\u0633\u0627\u0644 \u0633\u0627\u062e\u062a","\u0631\u0646\u06af","\u062a\u0627\u0631\u06cc\u062e \u0648\u0631\u0648\u062f \u0628\u0647 \u0628\u0646\u062f\u0631 (\u0634\u0645\u0633\u06cc)","\u0647\u0632\u06cc\u0646\u0647 \u0631\u06cc\u06a9\u0627\u0648\u0631\u06cc","\u0645\u0642\u0635\u062f","\u0647\u0632\u06cc\u0646\u0647 \u062d\u0645\u0644"] as const;
export type Classification = "VALID" | "INVALID" | "DUPLICATE_IN_FILE" | "DUPLICATE_IN_DATABASE";
export type ImportRow = { excelRowNumber: number; chassisSuffix: string | null; vehicle: VehicleInput | null; importData?: Record<string, unknown>; classification: Classification; errors: Record<string, string[]> };

function vehicleValidationMessage(issue: { path: PropertyKey[]; code: string }) {
  const field = String(issue.path[0] ?? "row");
  if (field === "chassisSuffix") return "شماره شاسی باید دقیقاً شامل ۶ رقم باشد.";
  const label: Record<string, string> = { manufacturer: "سازنده", model: "مدل", modelYear: "سال ساخت", exteriorColor: "رنگ بدنه", notes: "یادداشت" };
  if (field === "modelYear") return "سال ساخت باید یک عدد معتبر در بازه مجاز باشد.";
  const subject = label[field] ?? "اطلاعات ردیف";
  return issue.code === "too_big" ? `${subject} از حد مجاز بیشتر است.` : `مقدار ${subject} معتبر نیست.`;
}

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
 const details = workbook.addWorksheet("\u0645\u0634\u062e\u0635\u0627\u062a \u0645\u062d\u0645\u0648\u0644\u0647", { views: [{ rightToLeft: true }] });
 details.addRows([["ستون", "راهنما"], ["شماره شاسی", "شش رقم پایانی را به‌صورت متن وارد کنید تا صفرهای ابتدایی حفظ شوند."], ["نام مشتری و شماره تماس", "در صورت خالی بودن شماره تماس، در پیش‌نمایش مشتری را انتخاب یا ایجاد کنید."], ["شماره شاسی تکراری", "ردیف تکراری وارد نمی‌شود؛ اشتراک شش رقم پایانی نیازمند تأیید کارمند است."]]);
 details.columns = [{ width: 30 }, { width: 40 }];
 return Buffer.from(await workbook.xlsx.writeBuffer());
}

function text(cell: ExcelJS.Cell): string | number | Date | null {
  if (cell.type === ExcelJS.ValueType.Formula || cell.type === ExcelJS.ValueType.Hyperlink || cell.type === ExcelJS.ValueType.RichText) throw new Error("فرمول یا نوع سلول پشتیبانی‌نشده است.");
  const value = cell.value;
  if (value === null || value === undefined) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number") return typeof value === "string" ? value.normalize("NFKC").trim() : value;
  throw new Error("نوع سلول پشتیبانی‌نشده است.");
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
    const suffixMatch = chassis.match(/(\d{6})$/);
    const suffix = suffixMatch?.[1] ?? chassis;
    const year = values[5] === null || values[5] === "" ? null : Number(values[5]);
    const carName = String(values[1] ?? "").trim();
    const parsed = vehicleInputSchema.safeParse({ chassisSuffix: suffix, manufacturer: null, model: carName || null, modelYear: year, exteriorColor: values[6] ?? null, notes: null });
    const errors: Record<string, string[]> = parsed.success ? {} : parsed.error.issues.reduce<Record<string, string[]>>((out, issue) => { const key = String(issue.path[0] ?? "row"); (out[key] ??= []).push(vehicleValidationMessage(issue)); return out; }, {});
    const recovery = values[8] === null || values[8] === "" ? null : String(values[8]).trim();
    let destination = values[9] === null || values[9] === "" ? null : String(values[9]).trim();
    let shipping = values[10] === null || values[10] === "" ? null : String(values[10]).trim();
    // Some source exports place a textual destination under the final cost header.
    // Preserve it as destination; never treat that text as a financial amount.
    if (!destination && shipping && !/^[\d\u06F0-\u06F9\u0660-\u0669]+(?:[.,/][\d\u06F0-\u06F9\u0660-\u0669]+)*$/.test(shipping)) { destination = shipping; shipping = null; }
    for (const [field, amount] of [["recoveryCost", recovery], ["shippingCost", shipping]] as const) if (amount && !/^[\d\u06F0-\u06F9\u0660-\u0669]+(?:[.,][\d\u06F0-\u06F9\u0660-\u0669]{1,4})?$/.test(amount)) errors[field] = ["مبلغ هزینه مبهم یا نامعتبر است؛ آن را اصلاح کنید یا خالی بگذارید."];
    if (values[7] !== null && values[7] !== "" && !jalaliDateToGregorian(values[7])) errors.entryDate = ["تاریخ ورود به بندر باید به‌صورت تاریخ شمسی معتبر وارد شود."];
    const customerName = String(values[4] ?? "").trim();
    if (!customerName) errors.customerName = ["Customer name is required."];
    const duplicate = Boolean(chassis && seenChassis.has(chassis));
    if (chassis) seenChassis.add(chassis);
    if (duplicate) errors.chassis = ["Duplicate full chassis number in Persian sheet."];
    const valid = parsed.success && Object.keys(errors).every(key => duplicate && key === "chassis");
    rows.push({ excelRowNumber: rowNo, chassisSuffix: suffix || null, vehicle: parsed.success ? parsed.data : null, importData: { sourceRow: values[0], chassis, customerName, phone: values[3] ? String(values[3]) : null, entryDateJalali: values[7], recoveryCost: recovery, destination, shippingCost: shipping }, classification: duplicate && valid ? "DUPLICATE_IN_FILE" : valid ? "VALID" : "INVALID", errors });
  }
  if (!rows.length) throw new Error("No data rows found");
  return rows;
}

export async function savePreview(filename: string, employeeId: string, rows: ImportRow[], vesselName = "نامشخص", costCurrency: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const suffixes = [...new Set(rows.flatMap(row => row.chassisSuffix ? [row.chassisSuffix] : []))];
  const existing = await prisma.vehicle.findMany({ where: { vin: { in: suffixes } }, select: { id: true, vin: true, identifier: true, manufacturer: true, model: true, modelYear: true, importRows: { select: { importData: true }, take: 1 } } });
  const namesWithoutPhone = [...new Set(rows.filter(row => row.classification === "VALID" && !String(row.importData?.phone ?? "").trim()).map(row => String(row.importData?.customerName ?? "").trim()).filter(Boolean))];
  const customerMatches = namesWithoutPhone.length ? await prisma.customer.findMany({ where: { displayName: { in: namesWithoutPhone } }, select: { id: true, identifier: true, displayName: true, phone: true } }) : [];
  const auditedRows = rows.map(row => {
    if (row.classification !== "VALID") return row;
    const rawChassis = String(row.importData?.chassis ?? "");
    const sameSuffixRows = rows.filter(candidate => candidate.chassisSuffix === row.chassisSuffix && candidate.excelRowNumber !== row.excelRowNumber);
    const distinctChassisCollision = sameSuffixRows.some(candidate => String(candidate.importData?.chassis ?? "") !== rawChassis);
    const match = existing.find(vehicle => vehicle.vin === row.chassisSuffix);
    if (!match && !distinctChassisCollision) return { ...row, importData: { ...row.importData, customerCandidates: customerMatches.filter(customer => customer.displayName === row.importData?.customerName) } };
    const importedChassis = match?.importRows.map(importRow => importRow.importData && typeof importRow.importData === "object" ? String((importRow.importData as Record<string, unknown>).chassis ?? "") : "").find(Boolean);
    const exactExisting = Boolean(match && importedChassis && importedChassis === rawChassis);
    const classification = exactExisting ? "DUPLICATE_IN_DATABASE" as const : "SUFFIX_COLLISION" as const;
    return { ...row, classification, errors: { ...row.errors, chassis: [exactExisting ? "این شماره شاسی قبلاً وارد شده است؛ این ردیف تکراری است و وارد نخواهد شد." : "شش رقم پایانی با خودروی دیگری مشترک است. مشخصات را بررسی و در صورت تأیید، ورود خودروی مستقل را انتخاب کنید."] }, importData: { ...row.importData, customerCandidates: customerMatches.filter(customer => customer.displayName === row.importData?.customerName), collisionCandidates: match ? [{ id: match.id, identifier: match.identifier, model: match.model, manufacturer: match.manufacturer, modelYear: match.modelYear }] : [] } };
  });
  const batch = await prisma.vehicleImportBatch.create({ data: { filename: filename.slice(0, 255), vesselName, costCurrency, uploadedById: employeeId, totalRows: auditedRows.length, previewTokenHash: createHash("sha256").update(token).digest("hex"), rows: { create: auditedRows.map((row) => ({ excelRowNumber: row.excelRowNumber, vin: row.chassisSuffix, ...(row.vehicle ? { vehicleData: { ...row.vehicle } } : {}), ...(row.importData ? { importData: row.importData as Prisma.InputJsonValue } : {}), classification: row.classification, errors: row.errors })) } }, include: { rows: { orderBy: { excelRowNumber: "asc" } } } });
  return { batchId: batch.id, previewToken: token, rows: batch.rows.map((saved, index) => ({ ...saved, chassisSuffix: saved.vin, vehicle: auditedRows[index].vehicle, importData: auditedRows[index].importData })) };
}

export async function confirmImport(batchId: string, token: string | null, employeeId: string, confirmedCollisionRows: number[] = [], customerResolutions: Record<string, string> = {}, costEdits: Record<string, { recoveryCost: string; shippingCost: string }> = {}) {
  const batch = await prisma.vehicleImportBatch.findFirst({ where: { id: batchId, uploadedById: employeeId } });
  if (!batch) throw new ImportWorkflowError("BATCH_NOT_FOUND", "Import batch not found", 404);
  if (batch.status === "COMPLETED") return { alreadyProcessed: true, imported: batch.importedRows, rejected: batch.rejectedRows } as const;
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 10 * 60_000);
  const recoveryAllowed = !token && batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt < staleBefore);
  if (!recoveryAllowed && (!token || batch.previewTokenHash !== createHash("sha256").update(token).digest("hex"))) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid or expired", 400);
  const hash = batch.previewTokenHash;
  if (!hash) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token missing", 400);
  if (batch.status === "PROCESSING" && (!batch.processingStartedAt || batch.processingStartedAt >= staleBefore)) {
    return { alreadyProcessed: false, processing: true, imported: batch.importedRows, rejected: batch.rejectedRows } as const;
  }
  const editableRows = await prisma.vehicleImportRow.findMany({ where: { batchId, outcome: "PENDING" }, select: { id: true, excelRowNumber: true, importData: true, errors: true } });
  for (const [rowText, amounts] of Object.entries(costEdits)) {
    const rowNumber = Number(rowText);
    const row = editableRows.find(candidate => candidate.excelRowNumber === rowNumber);
    if (!row) throw new ImportWorkflowError("INVALID_RESOLUTION", "ردیف اصلاح هزینه معتبر نیست.", 400);
    const details = row.importData && typeof row.importData === "object" ? row.importData as Record<string, unknown> : {};
    const errors = row.errors && typeof row.errors === "object" ? row.errors as Record<string, unknown> : {};
    for (const key of ["recoveryCost", "shippingCost"] as const) {
      const raw = amounts[key].trim();
      const normalized = raw.replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/[\u066B،]/g, ".");
      if (normalized && !/^\d+(?:[.,]\d{1,4})?$/.test(normalized)) throw new ImportWorkflowError("INVALID_RESOLUTION", "مبلغ هزینه باید عدد معتبر باشد یا خالی بماند.", 400);
      details[key] = normalized;
      delete errors[key];
    }
    const vehicleRow = await prisma.vehicleImportRow.findUnique({ where: { id: row.id }, select: { vehicleData: true } });
    const valid = Object.keys(errors).length === 0 && vehicleInputSchema.safeParse(vehicleRow?.vehicleData).success;
    await prisma.vehicleImportRow.update({ where: { id: row.id }, data: { importData: details as Prisma.InputJsonValue, errors: errors as Prisma.InputJsonValue, ...(valid ? { classification: "VALID" } : {}) } });
  }
  const resolutionRows = await prisma.vehicleImportRow.findMany({ where: { batchId, outcome: "PENDING", classification: { in: ["VALID", "SUFFIX_COLLISION"] } }, select: { id: true, importData: true, classification: true, excelRowNumber: true } });
  if (confirmedCollisionRows.some(number => !resolutionRows.some(row => row.excelRowNumber === number && row.classification === "SUFFIX_COLLISION"))) throw new ImportWorkflowError("INVALID_RESOLUTION", "Collision confirmation does not match this preview", 400);
  for (const row of resolutionRows) {
    if (row.classification === "SUFFIX_COLLISION" && !confirmedCollisionRows.includes(row.excelRowNumber)) continue;
    if (!row.importData) continue;
    const details = row.importData && typeof row.importData === "object" ? row.importData as Record<string, unknown> : {};
    if (String(details.phone ?? "").trim()) continue;
    const name = String(details.customerName ?? "").trim();
    const choice = customerResolutions[name];
    const candidates = Array.isArray(details.customerCandidates) ? details.customerCandidates as { id?: unknown }[] : [];
    if (!name || !choice || (choice !== "CREATE" && !candidates.some(candidate => candidate.id === choice))) throw new ImportWorkflowError("INVALID_RESOLUTION", "Customer resolution is missing or invalid", 400);
  }
  const claimed = await prisma.vehicleImportBatch.updateMany({ where: { id: batchId, uploadedById: employeeId, previewTokenHash: hash, OR: [{ status: "PREVIEWED" }, { status: "PROCESSING", processingStartedAt: { lt: staleBefore } }, { status: "PROCESSING", processingStartedAt: null }] }, data: { status: "PROCESSING", confirmedAt: batch.confirmedAt ?? now, processingStartedAt: now } });
  if (claimed.count !== 1) {
    const latest = await prisma.vehicleImportBatch.findUniqueOrThrow({ where: { id: batchId } });
    return { alreadyProcessed: latest.status === "COMPLETED", processing: latest.status === "PROCESSING", imported: latest.importedRows, rejected: latest.rejectedRows } as const;
  }

  for (const excelRowNumber of [...new Set(confirmedCollisionRows)]) {
    const row = resolutionRows.find(candidate => candidate.excelRowNumber === excelRowNumber)!;
    const data = row.importData && typeof row.importData === "object" ? row.importData as Record<string, unknown> : {};
    await prisma.vehicleImportRow.update({ where: { id: row.id }, data: { importData: { ...data, confirmedSuffixCollision: true } as Prisma.InputJsonValue } });
  }

  let vesselShipmentId = batch.vesselShipmentId;
  if (vesselShipmentId === null) {
    vesselShipmentId = await prisma.$transaction(async tx => {
      const vessel = await tx.vesselShipment.create({ data: { identifier: await nextTransportIdentifier(tx, "vesselShipment"), vesselName: batch.vesselName, createdById: employeeId } });
      await tx.vesselShipmentStatusHistory.create({ data: { vesselShipmentId: vessel.id, toStatus: "PREPARING", actorId: employeeId } });
      await tx.vehicleImportBatch.update({ where: { id: batchId }, data: { vesselShipmentId: vessel.id } });
      return vessel.id;
    });
  }

  // Claiming a batch is atomic; each pending row is then its own transaction.
  // A crash leaves PROCESSING plus PENDING rows, which a retry can safely resume.
  const pending = await prisma.vehicleImportRow.findMany({ where: { batchId, outcome: "PENDING", classification: { in: ["VALID", "SUFFIX_COLLISION"] } }, orderBy: { excelRowNumber: "asc" } });
  const resolvedCustomers = new Map<string, string>();
  for (const row of pending) {
    const details = row.importData && typeof row.importData === "object" ? row.importData as Record<string, unknown> : {};
    if (row.classification === "SUFFIX_COLLISION" && details.confirmedSuffixCollision !== true) continue;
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
        if (row.importData) {
          const phone = typeof details.phone === "string" && details.phone.trim() ? details.phone : null;
          const customerInput = customerInputSchema.safeParse({ type: "INDIVIDUAL", displayName: String(details.customerName ?? ""), phone });
          if (!customerInput.success) throw new Error("Invalid customer data in import row");
          let customer = phone ? await tx.customer.findFirst({ where: { phone: customerInput.data.phone! } }) : null;
          if (!phone) {
            const name = customerInput.data.displayName;
            const choice = customerResolutions[name];
            const candidates = Array.isArray(details.customerCandidates) ? details.customerCandidates as { id?: unknown }[] : [];
            if (!choice) throw new Error("Customer resolution is required for this name group");
            if (choice === "CREATE") {
              const resolvedId = typeof details.resolvedCustomerId === "string" ? details.resolvedCustomerId : resolvedCustomers.get(name);
              customer = resolvedId ? await tx.customer.findUnique({ where: { id: resolvedId } }) : null;
            } else {
              if (!candidates.some(candidate => candidate.id === choice)) throw new Error("Customer choice is not in the preview candidates");
              customer = await tx.customer.findUnique({ where: { id: choice } });
              if (!customer) throw new Error("Selected customer no longer exists");
            }
          }
          if (!customer) customer = await customerService.createWithin(tx, customerInput.data);
          if (!phone && customerResolutions[customerInput.data.displayName] === "CREATE") {
            resolvedCustomers.set(customerInput.data.displayName, customer.id);
            for (const sibling of pending) {
              if (sibling.id === row.id || sibling.outcome !== "PENDING") continue;
              const siblingData = sibling.importData && typeof sibling.importData === "object" ? sibling.importData as Record<string, unknown> : {};
              if (siblingData.customerName !== customerInput.data.displayName) continue;
              await tx.vehicleImportRow.update({ where: { id: sibling.id }, data: { importData: { ...siblingData, resolvedCustomerId: customer.id } as Prisma.InputJsonValue } });
            }
          }
          await tx.vehicleCustomerRelationship.create({ data: { vehicleId: vehicle.id, customerId: customer.id, createdById: employeeId } });
          const shipment = await tx.shipmentCase.create({ data: { vehicleId: vehicle.id, vehicleAssignedById: employeeId, identifier: await nextTransportIdentifier(tx, "shipmentCase"), status: "RECEIVED_IN_DUBAI", destination: typeof details.destination === "string" ? details.destination : null, portEntryAt: jalaliDateToGregorian(details.entryDateJalali) } });
          await tx.shipmentStatusHistory.create({ data: { shipmentCaseId: shipment.id, toStatus: "RECEIVED_IN_DUBAI", actorId: employeeId, reason: "Created from Persian manifest import" } });
          await tx.vesselShipmentCaseAssignment.create({ data: { vesselShipmentId: vesselShipmentId!, shipmentCaseId: shipment.id, assignedById: employeeId } });
        }
        const incurredAt = jalaliDateToGregorian(details.entryDateJalali);
        if (batch.costCurrency) {
          for (const [key, categoryName] of [["recoveryCost", "Recovery"], ["shippingCost", "Shipping"]] as const) {
            const rawAmount = details[key];
            if (typeof rawAmount !== "string" || !rawAmount) continue;
            const amount = rawAmount.replace(/[\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/,/g, ".");
            const category = await tx.costCategory.upsert({ where: { name: categoryName }, create: { name: categoryName, sortOrder: categoryName === "Recovery" ? 10 : 20 }, update: {} });
            await tx.vehicleCost.create({ data: { identifier: await nextTransportIdentifier(tx, "cost"), vehicleId: vehicle.id, categoryId: category.id, description: categoryName, amount: new Prisma.Decimal(amount), currency: batch.costCurrency, incurredAt: incurredAt ?? new Date(), createdById: employeeId, creationIdempotencyKey: `import:${row.id}:${key}` } });
          }
        }
        const saved = await tx.vehicleImportRow.updateMany({ where: { id: row.id, outcome: "PROCESSING" }, data: { outcome: "IMPORTED", vehicleId: vehicle.id } });
        if (saved.count !== 1) throw new Error("Import row claim was lost");
      });
    } catch (error) {
      // A uniqueness conflict is row-local; other failures leave the row pending for recovery.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      await prisma.vehicleImportRow.updateMany({ where: { id: row.id, outcome: { in: ["PENDING", "PROCESSING"] } }, data: { outcome: "REJECTED", classification: "INVALID", errors: { row: ["این ردیف با یک رکورد موجود تعارض دارد."] } } });
    }
  }
  const totals = await prisma.$transaction(async (tx) => {
    await tx.vehicleImportRow.updateMany({ where: { batchId, outcome: "PENDING", OR: [{ classification: { in: ["INVALID", "DUPLICATE_IN_FILE", "DUPLICATE_IN_DATABASE"] } }, { classification: "SUFFIX_COLLISION", NOT: { importData: { path: ["confirmedSuffixCollision"], equals: true } } }] }, data: { outcome: "REJECTED" } });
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
