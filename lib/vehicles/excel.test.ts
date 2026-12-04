import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: { vehicle: { findMany: vi.fn() }, customer: { findMany: vi.fn().mockResolvedValue([]) }, vehicleImportBatch: { create: vi.fn() } } }));
import { prisma } from "@/lib/prisma";
import { HEADERS, parseWorkbook, savePreview } from "./excel";

describe("Persian manifest import", () => {
  it("uses only the Persian vehicle worksheet and extracts chassis suffixes", async () => {
    const rows = await parseWorkbook(await readFile("manifest_ramesh14_shamsi.xlsx"));
    expect(HEADERS).toHaveLength(11);
    expect(rows).toHaveLength(56);
    expect(rows[0]).toMatchObject({ chassisSuffix: "415776", classification: "INVALID" });
    expect(rows[0].errors.recoveryCost?.[0]).toContain("مبلغ هزینه مبهم");
    expect(rows[1]).toMatchObject({ chassisSuffix: "724646", classification: "VALID" });
    expect(rows[1].importData).toMatchObject({ customerName: "امیر استرالیا", phone: null });
  });

  it("does not accept a workbook that lacks the Persian vehicle worksheet", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("English only");
    await expect(parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()))).rejects.toThrow("Persian vehicle sheet is missing");
  });

  it("classifies exact repeated chassis rows as duplicates while keeping their parsed vehicle context", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("فهرست خودروها");
    sheet.addRow([...HEADERS]);
    sheet.addRow([1, "Honda Accord", "JH4TB2H26CC000001", "", "مشتری", "2020", "سفید", "", "", "", ""]);
    sheet.addRow([2, "Honda Accord", "JH4TB2H26CC000001", "", "مشتری", "2020", "سفید", "", "", "", ""]);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows[0]).toMatchObject({ classification: "VALID", chassisSuffix: "000001" });
    expect(rows[1]).toMatchObject({ classification: "DUPLICATE_IN_FILE", chassisSuffix: "000001", vehicle: { model: "Honda Accord" } });
  });

  it("treats an existing suffix match as a collision requiring an explicit decision", async () => {
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([{ id: "vehicle-1", vin: "004352", identifier: "VEH-000001", manufacturer: "Honda", model: "Civic", modelYear: 2020, importRows: [] }] as never);
    vi.mocked(prisma.vehicleImportBatch.create).mockImplementation(async (args: never) => ({ id: "batch-1", rows: (args as { data: { rows: { create: unknown[] } } }).data.rows.create } as never));
    const rows = [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { chassisSuffix: "004352", manufacturer: null, model: "Accord", modelYear: null, exteriorColor: null, notes: null }, importData: { chassis: "JH4TB2H26CC004352", customerName: "A" }, classification: "VALID" as const, errors: {} }];
    const preview = await savePreview("cars.xlsx", "employee-1", rows);
    expect(preview.rows[0]).toMatchObject({ classification: "SUFFIX_COLLISION", vehicleData: { model: "Accord" } });
    expect(preview.rows[0].errors).toMatchObject({ chassis: [expect.stringContaining("مشترک")] });
  });
});
