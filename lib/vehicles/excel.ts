import ExcelJS from "exceljs";
import { createHash, randomBytes } from "node:crypto";
import { newId, query, withTransaction } from "@/lib/db";
import { customerService } from "@/lib/customers/service";

import { vehicleInputSchema, type VehicleInput } from "./validation";
import { vehicleService } from "./service";
import { customerInputSchema, normalizePhone } from "@/lib/customers/validation";
import { nextTransportIdentifier } from "@/lib/transport/identifiers";
import { normalizePartNumber } from "@/lib/vessels/part";

export const MAX_IMPORT_BYTES = Number(process.env.VEHICLE_IMPORT_MAX_BYTES ?? 5 * 1024 * 1024);
export const MAX_IMPORT_ROWS = Number(process.env.VEHICLE_IMPORT_MAX_ROWS ?? 500);
export const IMPORT_PROCESSING_STALE_MS = 2 * 60_000;
export const HEADERS = [
  "\u0631\u062f\u06cc\u0641",
  "\u0646\u0627\u0645 \u062e\u0648\u062f\u0631\u0648",
  "\u0634\u0645\u0627\u0631\u0647 \u0634\u0627\u0633\u06cc",
  "\u0634\u0645\u0627\u0631\u0647 \u062a\u0644\u0641\u0646",
  "\u0646\u0627\u0645 \u0645\u0634\u062a\u0631\u06cc",
  "\u0633\u0627\u0644 \u0633\u0627\u062e\u062a",
  "\u0631\u0646\u06af",
  "\u062a\u0627\u0631\u06cc\u062e \u0648\u0631\u0648\u062f \u0628\u0647 \u0628\u0646\u062f\u0631 (\u0634\u0645\u0633\u06cc)",
  "\u0647\u0632\u06cc\u0646\u0647 \u0631\u06cc\u06a9\u0627\u0648\u0631\u06cc",
  "\u0645\u0642\u0635\u062f",
  "\u0647\u0632\u06cc\u0646\u0647 \u062d\u0645\u0644",
] as const;
export type Classification = "VALID" | "INVALID" | "DUPLICATE_IN_FILE" | "DUPLICATE_IN_DATABASE";
export type ImportRow = {
  excelRowNumber: number;
  chassisSuffix: string | null;
  vehicle: VehicleInput | null;
  sourceValues?: unknown[];
  importData?: Record<string, unknown>;
  classification: Classification;
  errors: Record<string, string[]>;
};

export class ImportWorkflowError extends Error {
  constructor(
    public code: "BATCH_NOT_FOUND" | "PREVIEW_TOKEN_INVALID" | "INVALID_RESOLUTION",
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function jalaliDateToGregorian(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const match = String(value)
    .normalize("NFKC")
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 1776))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 1632))
    .match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  const target = match.slice(1).map(Number);
  const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    calendar: "persian",
    numberingSystem: "latn",
    timeZone: "UTC",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const start = Date.UTC(target[0] + 621, 0, 1);
  for (let day = -100; day < 400; day++) {
    const date = new Date(start + day * 86_400_000);
    const parts = Object.fromEntries(
      formatter.formatToParts(date).map((part) => [part.type, Number(part.value)]),
    );
    if (parts.year === target[0] && parts.month === target[1] && parts.day === target[2])
      return date;
  }
  return null;
}

export async function createTemplate() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(
    "\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627",
    { views: [{ rightToLeft: true }] },
  );
  sheet.addRow([...HEADERS]);
  sheet.getRow(1).font = { bold: true };
  sheet.columns = HEADERS.map(() => ({ width: 22 }));
  sheet.addRow([1, "نمونه خودرو", "000001", "", "مشتری نمونه", "1404", "سفید", "", "", "", ""]);
  sheet.getCell("C2").numFmt = "@";
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function text(cell: ExcelJS.Cell): string | number | Date | null {
  const value = cell.value;
  if (value === null || value === undefined) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" || typeof value === "number")
    return typeof value === "string" ? value.normalize("NFKC").trim() : value;
  if (typeof value === "object" && "formula" in value)
    return typeof value.result === "string" || typeof value.result === "number"
      ? value.result
      : null;
  if (typeof value === "object" && "text" in value && typeof value.text === "string")
    return value.text;
  if (typeof value === "object" && "richText" in value && Array.isArray(value.richText))
    return value.richText.map((part) => part.text).join("");
  return null;
}

export async function parseWorkbook(buffer: Uint8Array): Promise<ImportRow[]> {
  if (!buffer.length) throw new Error("Empty workbook");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet = workbook.getWorksheet(
    "\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627",
  );
  if (!sheet) throw new Error("Persian vehicle sheet is missing");
  if (
    sheet.rowCount < 2 ||
    sheet.rowCount > MAX_IMPORT_ROWS + 1 ||
    sheet.columnCount > HEADERS.length
  )
    throw new Error("Invalid row or column count");
  const headers = (sheet.getRow(1).values as (string | undefined)[])
    .slice(1, HEADERS.length + 1)
    .map((value) =>
      String(value ?? "")
        .normalize("NFKC")
        .trim(),
    );
  if (HEADERS.some((header, index) => headers[index] !== header))
    throw new Error("Persian manifest columns do not match");
  const rows: ImportRow[] = [];
  const seenChassis = new Set<string>();
  for (let rowNo = 2; rowNo <= sheet.rowCount; rowNo++) {
    const row = sheet.getRow(rowNo);
    let values: (string | number | Date | null)[];
    try {
      values = HEADERS.map((_, index) => text(row.getCell(index + 1)));
    } catch (error) {
      rows.push({
        excelRowNumber: rowNo,
        chassisSuffix: null,
        vehicle: null,
        classification: "INVALID",
        errors: { row: [(error as Error).message] },
      });
      continue;
    }
    if (values.every((value) => value === null || value === "")) continue;
    const chassis = String(values[2] ?? "")
      .normalize("NFKC")
      .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 1776))
      .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 1632))
      .replace(/\s/g, "");
    const normalizedDigits = chassis.replace(/\D/g, "");
    const suffix = /^\d{6}$/.test(chassis)
      ? chassis
      : /^[A-Z0-9]{17}$/i.test(chassis) && normalizedDigits.length >= 6
        ? normalizedDigits.slice(-6)
        : "";
    const yearValue = values[5] === null || values[5] === "" ? null : Number(values[5]);
    const year =
      yearValue !== null &&
      Number.isInteger(yearValue) &&
      yearValue >= 1886 &&
      yearValue <= new Date().getFullYear() + 1
        ? yearValue
        : null;
    const carName = String(values[1] ?? "")
      .trim()
      .slice(0, 100);
    const vehicle: VehicleInput | null = suffix
      ? {
          chassisSuffix: suffix,
          manufacturer: null,
          model: carName || null,
          modelYear: year,
          exteriorColor: typeof values[6] === "string" ? values[6].slice(0, 60) || null : null,
          notes: null,
        }
      : null;
    const recovery = values[8] === null || values[8] === "" ? null : String(values[8]).trim();
    let destination = values[9] === null || values[9] === "" ? null : String(values[9]).trim();
    let shipping = values[10] === null || values[10] === "" ? null : String(values[10]).trim();
    // Some source exports place a textual destination under the final cost header.
    // Preserve it as destination; never treat that text as a financial amount.
    if (
      !destination &&
      shipping &&
      !/^[\d\u06F0-\u06F9\u0660-\u0669]+(?:[.,/][\d\u06F0-\u06F9\u0660-\u0669]+)*$/.test(shipping)
    ) {
      destination = shipping;
      shipping = null;
    }
    const customerName = String(values[4] ?? "").trim();
    const duplicate = Boolean(suffix && seenChassis.has(suffix));
    if (suffix) seenChassis.add(suffix);
    const valid = Boolean(suffix);
    rows.push({
      excelRowNumber: rowNo,
      chassisSuffix: suffix || null,
      vehicle,
      sourceValues: values.map((value) => (value instanceof Date ? value.toISOString() : value)),
      importData: {
        sourceRow: values[0],
        sourceValues: values.map((value) => (value instanceof Date ? value.toISOString() : value)),
        chassis,
        customerName,
        phone: values[3] ? String(values[3]) : null,
        entryDateJalali: values[7],
        recoveryCost: recovery,
        destination,
        shippingCost: shipping,
      },
      classification: duplicate && valid ? "DUPLICATE_IN_FILE" : valid ? "VALID" : "INVALID",
      errors: valid
        ? {}
        : {
            chassis: [
              "شماره شاسی باید شش رقم داشته باشد؛ برای شناسه ۱۷ نویسه‌ای، شش رقم پایانیِ عددی استخراج می‌شود.",
            ],
          },
    });
  }
  if (!rows.length) throw new Error("No data rows found");
  return rows;
}

export async function savePreview(
  filename: string,
  employeeId: string,
  rows: ImportRow[],
  vesselName = "نامشخص",
  costCurrency: string | null = null,
  partValue: unknown = null,
) {
  const partNumber = normalizePartNumber(partValue);
  const token = randomBytes(32).toString("base64url");
  const suffixes = [
    ...new Set(rows.flatMap((row) => (row.chassisSuffix ? [row.chassisSuffix] : []))),
  ];
  const existing = (
    await query<{ vin: string }>(`SELECT vin FROM vehicles WHERE vin=ANY($1::text[])`, [suffixes])
  ).rows;
  const existingSuffixes = new Set(existing.map((vehicle) => vehicle.vin));
  const auditedRows = rows.map((row) =>
    row.classification === "VALID" && row.chassisSuffix && existingSuffixes.has(row.chassisSuffix)
      ? {
          ...row,
          classification: "DUPLICATE_IN_DATABASE" as const,
          errors: { chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] },
        }
      : row,
  );
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const batchId = newId();
  const saved = await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO vehicle_import_batches (id,filename,vessel_name,cost_currency,requested_part_number,uploaded_by_id,total_rows,preview_token_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        batchId,
        filename.slice(0, 255),
        vesselName,
        costCurrency,
        partNumber,
        employeeId,
        auditedRows.length,
        tokenHash,
      ],
    );
    const results = [];
    for (const row of auditedRows) {
      const result = await client.query(
        `INSERT INTO vehicle_import_rows (id,batch_id,excel_row_number,vin,vehicle_data,import_data,classification,outcome,errors) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,'PENDING',$8::jsonb) RETURNING id,batch_id AS "batchId",excel_row_number AS "excelRowNumber",vin,vehicle_data AS "vehicleData",import_data AS "importData",classification,outcome,errors,vehicle_id AS "vehicleId",created_at AS "createdAt"`,
        [
          newId(),
          batchId,
          row.excelRowNumber,
          row.chassisSuffix,
          row.vehicle ? JSON.stringify(row.vehicle) : null,
          row.importData ? JSON.stringify(row.importData) : null,
          row.classification,
          JSON.stringify(row.errors),
        ],
      );
      results.push(result.rows[0]);
    }
    return results;
  });
  return {
    batchId,
    previewToken: token,
    rows: saved.map((row, index) => ({
      ...row,
      chassisSuffix: row.vin,
      vehicle: auditedRows[index].vehicle,
      sourceValues: auditedRows[index].sourceValues,
      importData: auditedRows[index].importData,
    })),
  };
}

export async function confirmImport(batchId: string, token: string | null, employeeId: string) {
  const found = await query<{
    id: string;
    filename: string;
    vesselName: string;
    costCurrency: string | null;
    requestedPartNumber: string | null;
    vesselShipmentId: string | null;
    uploadedById: string;
    createdAt: Date;
    confirmedAt: Date | null;
    processingStartedAt: Date | null;
    totalRows: number;
    importedRows: number;
    skippedRows: number;
    failedRows: number;
    rejectedRows: number;
    status: "PREVIEWED" | "PROCESSING" | "COMPLETED";
    previewTokenHash: string | null;
  }>(
    `SELECT id,filename,vessel_name AS "vesselName",cost_currency AS "costCurrency",requested_part_number::text AS "requestedPartNumber",vessel_shipment_id AS "vesselShipmentId",uploaded_by_id AS "uploadedById",created_at AS "createdAt",confirmed_at AS "confirmedAt",processing_started_at AS "processingStartedAt",total_rows AS "totalRows",imported_rows AS "importedRows",skipped_rows AS "skippedRows",failed_rows AS "failedRows",rejected_rows AS "rejectedRows",status,preview_token_hash AS "previewTokenHash" FROM vehicle_import_batches WHERE id=$1 AND uploaded_by_id=$2`,
    [batchId, employeeId],
  );
  const batch = found.rows[0];
  if (!batch) throw new ImportWorkflowError("BATCH_NOT_FOUND", "Import batch not found", 404);
  if (batch.status === "COMPLETED")
    return {
      alreadyProcessed: true,
      imported: batch.importedRows,
      skipped: batch.skippedRows,
      failed: batch.failedRows,
      rejected: batch.rejectedRows,
    } as const;
  const now = new Date();
  const staleBefore = new Date(now.getTime() - IMPORT_PROCESSING_STALE_MS);
  const recoveryAllowed =
    !token &&
    batch.status === "PROCESSING" &&
    (!batch.processingStartedAt || batch.processingStartedAt < staleBefore);
  if (
    !recoveryAllowed &&
    (!token || batch.previewTokenHash !== createHash("sha256").update(token).digest("hex"))
  )
    throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid or expired", 400);
  const hash = batch.previewTokenHash;
  if (!hash) throw new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token missing", 400);
  if (
    batch.status === "PROCESSING" &&
    (!batch.processingStartedAt || batch.processingStartedAt >= staleBefore)
  )
    return {
      alreadyProcessed: false,
      processing: true,
      imported: batch.importedRows,
      skipped: batch.skippedRows,
      failed: batch.failedRows,
      rejected: batch.rejectedRows,
    } as const;
  const claim = await query(
    `UPDATE vehicle_import_batches SET status='PROCESSING',confirmed_at=COALESCE(confirmed_at,$3),processing_started_at=$3 WHERE id=$1 AND uploaded_by_id=$2 AND preview_token_hash=$4 AND (status='PREVIEWED' OR (status='PROCESSING' AND (processing_started_at IS NULL OR processing_started_at<$5))) RETURNING id`,
    [batchId, employeeId, now, hash, staleBefore],
  );
  if (!claim.rowCount) {
    const latest = (
      await query<{
        status: string;
        importedRows: number;
        skippedRows: number;
        failedRows: number;
        rejectedRows: number;
      }>(
        `SELECT status,imported_rows AS "importedRows",skipped_rows AS "skippedRows",failed_rows AS "failedRows",rejected_rows AS "rejectedRows" FROM vehicle_import_batches WHERE id=$1`,
        [batchId],
      )
    ).rows[0];
    return {
      alreadyProcessed: latest.status === "COMPLETED",
      processing: latest.status === "PROCESSING",
      imported: latest.importedRows,
      skipped: latest.skippedRows,
      failed: latest.failedRows,
      rejected: latest.rejectedRows,
    } as const;
  }
  const pending = (
    await query<{
      id: string;
      excelRowNumber: number;
      vin: string | null;
      vehicleData: unknown;
      importData: unknown;
      classification: string;
      outcome: string;
    }>(
      `SELECT id,excel_row_number AS "excelRowNumber",vin,vehicle_data AS "vehicleData",import_data AS "importData",classification,outcome FROM vehicle_import_rows WHERE batch_id=$1 AND outcome='PENDING' AND classification='VALID' ORDER BY excel_row_number`,
      [batchId],
    )
  ).rows;
  let vesselShipmentId = batch.vesselShipmentId;
  if (vesselShipmentId === null && pending.length) {
    vesselShipmentId = await withTransaction(async (client) => {
      const id = newId();
      await client.query(
        `INSERT INTO vessel_shipments (id,identifier,vessel_name,part_number,created_by_id,updated_at) VALUES ($1,$2,$3,$4,$5,now())`,
        [id, await nextTransportIdentifier(client, "vesselShipment"), batch.vesselName, batch.requestedPartNumber, employeeId],
      );
      if (batch.requestedPartNumber !== null) await client.query(
        `INSERT INTO vessel_shipment_part_history (id,vessel_shipment_id,previous_part_number,new_part_number,actor_id) VALUES ($1,$2,NULL,$3,$4)`,
        [newId(),id,batch.requestedPartNumber,employeeId],
      );
      await client.query(
        `INSERT INTO vessel_shipment_status_history (id,vessel_shipment_id,to_status,actor_id) VALUES ($1,$2,'PREPARING',$3)`,
        [newId(), id, employeeId],
      );
      await client.query(`UPDATE vehicle_import_batches SET vessel_shipment_id=$2,requested_part_number=NULL WHERE id=$1`, [
        batchId,
        id,
      ]);
      return id;
    });
  }
  const resolvedCustomers = new Map<string, string>();
  for (const row of pending) {
    const details =
      row.importData && typeof row.importData === "object"
        ? (row.importData as Record<string, unknown>)
        : {};
    await query(
      `UPDATE vehicle_import_batches SET processing_started_at=now() WHERE id=$1 AND status='PROCESSING'`,
      [batchId],
    );
    const parsed = vehicleInputSchema.safeParse(row.vehicleData);
    if (!parsed.success) {
      await query(
        `UPDATE vehicle_import_rows SET outcome='REJECTED',classification='INVALID',errors=$2::jsonb WHERE id=$1`,
        [
          row.id,
          JSON.stringify(
            parsed.error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          ),
        ],
      );
      continue;
    }
    try {
      await withTransaction(async (client) => {
        const rowClaim = await client.query(
          `UPDATE vehicle_import_rows SET outcome='PROCESSING' WHERE id=$1 AND outcome='PENDING' RETURNING id`,
          [row.id],
        );
        if (!rowClaim.rowCount) return;
        await client.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
          parsed.data.chassisSuffix,
        ]);
        const existing = await client.query(`SELECT id FROM vehicles WHERE vin=$1 LIMIT 1`, [
          parsed.data.chassisSuffix,
        ]);
        if (existing.rowCount) {
          await client.query(
            `UPDATE vehicle_import_rows SET classification='DUPLICATE_IN_DATABASE',outcome='REJECTED',errors=$2::jsonb WHERE id=$1 AND outcome='PROCESSING'`,
            [row.id, JSON.stringify({ chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] })],
          );
          return;
        }
        const vehicle = await vehicleService.createWithin(client, parsed.data);
        if (row.importData && String(details.customerName ?? "").trim()) {
          const rawPhone =
            typeof details.phone === "string" && details.phone.trim()
              ? details.phone.slice(0, 40)
              : null;
          const customerName = String(details.customerName ?? "")
            .trim()
            .slice(0, 200);
          let input = customerInputSchema.safeParse({
            type: "INDIVIDUAL",
            displayName: customerName,
            phone: rawPhone,
          });
          if (!input.success && rawPhone)
            input = customerInputSchema.safeParse({
              type: "INDIVIDUAL",
              displayName: customerName,
              phone: null,
            });
          if (!input.success) throw new Error("Unable to identify customer from imported row");
          const phone = input.data.phone ?? null;
          const normalizeName = (value: string) =>
            value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("fa-IR");
          const candidates = await client.query<{
            id: string;
            displayName: string;
            phone: string | null;
          }>(
            `SELECT id,display_name AS "displayName",phone FROM customers WHERE ($1::text IS NULL OR phone=$1) AND display_name ILIKE $2`,
            [phone, `%${customerName.replace(/[\\%_]/g, "\\$&")}%`],
          );
          let customer =
            candidates.rows.find(
              (candidate) =>
                normalizeName(candidate.displayName) === normalizeName(input.data.displayName) &&
                (!phone || normalizePhone(candidate.phone ?? "") === normalizePhone(phone)),
            ) ?? null;
          if (!phone) {
            const key = normalizeName(input.data.displayName);
            const resolved = resolvedCustomers.get(key);
            if (!customer && resolved)
              customer =
                (
                  await client.query<{ id: string; displayName: string; phone: string | null }>(
                    `SELECT id,display_name AS "displayName",phone FROM customers WHERE id=$1`,
                    [resolved],
                  )
                ).rows[0] ?? null;
          }
          if (!customer) customer = await customerService.createWithin(client, input.data);
          if (!phone) resolvedCustomers.set(normalizeName(input.data.displayName), customer.id);
          await client.query(
            `INSERT INTO vehicle_customer_relationships (id,vehicle_id,customer_id,created_by_id) VALUES ($1,$2,$3,$4)`,
            [newId(), vehicle.id, customer.id, employeeId],
          );
        }
        if (row.importData) {
          const caseId = newId();
          await client.query(
            `INSERT INTO shipment_cases (id,identifier,vehicle_id,vehicle_assigned_by_id,status,destination,port_entry_at,updated_at) VALUES ($1,$2,$3,$4,'RECEIVED_IN_DUBAI',$5,$6,now())`,
            [
              caseId,
              await nextTransportIdentifier(client, "shipmentCase"),
              vehicle.id,
              employeeId,
              typeof details.destination === "string" ? details.destination : null,
              jalaliDateToGregorian(details.entryDateJalali)?.toISOString().slice(0, 10) ?? null,
            ],
          );
          await client.query(
            `INSERT INTO shipment_status_history (id,shipment_case_id,to_status,actor_id,reason) VALUES ($1,$2,'RECEIVED_IN_DUBAI',$3,$4)`,
            [newId(), caseId, employeeId, "Created from Persian manifest import"],
          );
          await client.query(
            `INSERT INTO vessel_shipment_case_assignments (id,vessel_shipment_id,shipment_case_id,assigned_by_id) VALUES ($1,$2,$3,$4)`,
            [newId(), vesselShipmentId, caseId, employeeId],
          );
        }
        const incurredAt =
          jalaliDateToGregorian(details.entryDateJalali)?.toISOString().slice(0, 10) ??
          new Date().toISOString().slice(0, 10);
        if (batch.costCurrency)
          for (const [key, categoryName] of [
            ["recoveryCost", "Recovery"],
            ["shippingCost", "Shipping"],
          ] as const) {
            const rawAmount = details[key];
            if (typeof rawAmount !== "string" || !rawAmount) continue;
            let amount = rawAmount
              .normalize("NFKC")
              .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 1776))
              .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 1632))
              .trim();
            if (/^\d{1,3}(?:[,/]\d{3})+$/.test(amount)) amount = amount.replace(/[,/]/g, "");
            if (!/^\d+(?:\.\d{1,4})?$/.test(amount)) continue;
            const category = await client.query<{ id: string }>(
              `INSERT INTO cost_categories (id,name,sort_order,updated_at) VALUES ($1,$2,$3,now()) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
              [newId(), categoryName, categoryName === "Recovery" ? 10 : 20],
            );
            await client.query(
              `INSERT INTO vehicle_costs (id,identifier,vehicle_id,category_id,description,amount,currency,incurred_at,created_by_id,creation_idempotency_key,updated_at) VALUES ($1,$2,$3,$4,$5,$6::numeric,$7,$8::date,$9,$10,now())`,
              [
                newId(),
                await nextTransportIdentifier(client, "cost"),
                vehicle.id,
                category.rows[0].id,
                categoryName,
                amount,
                batch.costCurrency,
                incurredAt,
                employeeId,
                `import:${row.id}:${key}`,
              ],
            );
          }
        const saved = await client.query(
          `UPDATE vehicle_import_rows SET outcome='IMPORTED',vehicle_id=$2 WHERE id=$1 AND outcome='PROCESSING'`,
          [row.id, vehicle.id],
        );
        if (!saved.rowCount) throw new Error("Import row claim was lost");
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505" &&
        row.vin
      ) {
        const exists = await query(`SELECT id FROM vehicles WHERE vin=$1`, [row.vin]);
        if (exists.rowCount) {
          await query(
            `UPDATE vehicle_import_rows SET classification='DUPLICATE_IN_DATABASE',outcome='REJECTED',errors=$2::jsonb WHERE id=$1 AND outcome IN ('PENDING','PROCESSING')`,
            [row.id, JSON.stringify({ chassis: ["این شماره شاسی پیش‌تر در سامانه ثبت شده است."] })],
          );
          continue;
        }
      }
      try {
        await query(
          `UPDATE vehicle_import_batches SET processing_started_at='epoch'::timestamptz WHERE id=$1 AND status='PROCESSING'`,
          [batchId],
        );
      } catch {
        console.error("Could not make failed vehicle import immediately recoverable");
      }
      throw error;
    }
  }
  const totals = await withTransaction(async (client) => {
    await client.query(
      `UPDATE vehicle_import_rows SET outcome='REJECTED' WHERE batch_id=$1 AND outcome='PENDING' AND classification IN ('INVALID','DUPLICATE_IN_FILE','DUPLICATE_IN_DATABASE')`,
      [batchId],
    );
    const groups = await client.query<{ outcome: string; classification: string; count: string }>(
      `SELECT outcome,classification,count(*)::text AS count FROM vehicle_import_rows WHERE batch_id=$1 GROUP BY outcome,classification`,
      [batchId],
    );
    const imported = groups.rows
      .filter((r) => r.outcome === "IMPORTED")
      .reduce((n, r) => n + Number(r.count), 0);
    const rejected = batch.totalRows - imported;
    const skipped = groups.rows
      .filter(
        (r) =>
          r.outcome === "REJECTED" &&
          ["DUPLICATE_IN_FILE", "DUPLICATE_IN_DATABASE"].includes(r.classification),
      )
      .reduce((n, r) => n + Number(r.count), 0);
    const failed = rejected - skipped;
    const updated = await client.query(
      `UPDATE vehicle_import_batches SET imported_rows=$2,skipped_rows=$3,failed_rows=$4,rejected_rows=$5,status='COMPLETED',preview_token_hash=NULL,processing_started_at=NULL WHERE id=$1 AND uploaded_by_id=$6 AND status='PROCESSING'`,
      [batchId, imported, skipped, failed, rejected, employeeId],
    );
    if (!updated.rowCount) throw new Error("Import batch finalization failed");
    return { imported, skipped, failed, rejected };
  });
  return {
    alreadyProcessed: false,
    imported: totals.imported,
    skipped: totals.skipped,
    failed: totals.failed,
    rejected: totals.rejected,
  } as const;
}
