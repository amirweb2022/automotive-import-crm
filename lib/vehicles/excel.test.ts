import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: { vehicle: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() } } }));
import { createTemplate, HEADERS, parseWorkbook } from "./excel";
import { prisma } from "@/lib/prisma";

describe("vehicle import workbook", () => {
  it("creates a two-sheet template with Persian headers and a text chassis suffix", async () => {
    const bytes = await createTemplate();
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(bytes);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["خودروها", "راهنما"]);
    expect(workbook.worksheets[0].getCell("A2").value).toBe("004352");
    expect(workbook.worksheets[0].getCell("A2").numFmt).toBe("@");
  });
  it("rejects malformed suffixes and permits duplicate suffixes in the file", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await createTemplate());
    const sheet = workbook.getWorksheet("خودروها")!;
    sheet.spliceRows(2, 1);
    sheet.addRow(["bad"]); sheet.addRow(["004352"]); sheet.addRow(["004352"]);
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([] as never);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows.map((row) => row.classification)).toEqual(["INVALID", "VALID", "VALID"]);
    expect(rows[0].errors.chassisSuffix[0]).toContain("۶ رقم");
    expect(rows[1].vehicle).toMatchObject({ chassisSuffix: "004352", manufacturer: null, model: null, modelYear: null });
    expect(prisma.vehicle.create).not.toHaveBeenCalled();
  });
  it("accepts the generated workbook with its Persian instruction sheet", async () => {
    const workbook = new (await import("exceljs")).default.Workbook();
    await workbook.xlsx.load(await createTemplate());
    const sheet = workbook.getWorksheet("خودروها")!;
    sheet.spliceRows(2, 1);
    sheet.addRow(["٠٠٤٣٥٢"]);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows).toHaveLength(1);
    expect(rows[0].classification).toBe("VALID");
  });
  it("rejects missing required columns", async () => {
    const ExcelJS = (await import("exceljs")).default; const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("خودروها"); sheet.addRow([HEADERS[0]]); sheet.addRow(["x"]);
    await expect(parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()))).rejects.toThrow();
  });
});
