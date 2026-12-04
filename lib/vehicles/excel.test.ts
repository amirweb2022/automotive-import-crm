import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: { vehicle: { findMany: vi.fn().mockResolvedValue([]) }, vehicleImportBatch: { create: vi.fn() } } }));
import { prisma } from "@/lib/prisma";
import { createTemplate, HEADERS, parseWorkbook, savePreview } from "./excel";

describe("Persian manifest import", () => {
  it("reads the canonical worksheet and preserves all eleven source values while extracting a six digit suffix", async () => {
    const rows = await parseWorkbook(await readFile("manifest_ramesh14_shamsi.xlsx"));
    expect(HEADERS).toHaveLength(11);
    expect(rows).toHaveLength(56);
    expect(rows[0]).toMatchObject({ chassisSuffix: "415776", classification: "VALID" });
    expect(rows[0].sourceValues).toHaveLength(11);
    expect(rows[1]).toMatchObject({ chassisSuffix: "724646", classification: "VALID" });
    expect(rows.filter(row => row.classification === "INVALID")).toEqual([]);
    expect(rows.filter(row => row.classification === "VALID")).toHaveLength(56);
    expect(rows.filter(row => [6, 21, 24, 45, 55].includes(row.excelRowNumber)).map(row => [row.excelRowNumber, row.chassisSuffix])).toEqual([
      [6, "613323"], [21, "032682"], [24, "907500"], [45, "363501"], [55, "923337"],
    ]);
  });

  it("fails when the required Persian sheet is absent", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet("English only");
    await expect(parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()))).rejects.toThrow("Persian vehicle sheet is missing");
  });

  it("generates the canonical one-sheet template with the exact source headers", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await createTemplate() as never);
    expect(workbook.worksheets.map(sheet => sheet.name)).toEqual(["فهرست خودروها"]);
    expect(workbook.worksheets[0].getRow(1).values.slice(1)).toEqual([...HEADERS]);
  });

  it("keeps the first repeated suffix and skips later occurrences", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("فهرست خودروها");
    sheet.addRow([...HEADERS]);
    sheet.addRow([1, "Honda", "JH4TB2H26CC000001"]);
    sheet.addRow([2, "Honda", "1HGCM82633A000001"]);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows.map(row => row.classification)).toEqual(["VALID", "DUPLICATE_IN_FILE"]);
  });

  it("reports an invalid chassis row with a Persian reason and source row number", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("فهرست خودروها");
    sheet.addRow([...HEADERS]);
    sheet.addRow([1, "Honda", "not-a-chassis"]);
    const [row] = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(row).toMatchObject({ excelRowNumber: 2, classification: "INVALID", errors: { chassis: [expect.stringContaining("شش رقم")] } });
  });

  it("automatically classifies a chassis suffix found in the database as duplicate", async () => {
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([{ vin: "004352" }] as never);
    vi.mocked(prisma.vehicleImportBatch.create).mockImplementation(async (args: never) => ({ id: "batch-1", rows: (args as { data: { rows: { create: unknown[] } } }).data.rows.create } as never));
    const rows = [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { chassisSuffix: "004352", manufacturer: null, model: "Accord", modelYear: null, exteriorColor: null, notes: null }, sourceValues: [null], classification: "VALID" as const, errors: {} }];
    const preview = await savePreview("cars.xlsx", "employee-1", rows);
    expect(preview.rows[0]).toMatchObject({ classification: "DUPLICATE_IN_DATABASE", vehicle: { model: "Accord" } });
  });
});
