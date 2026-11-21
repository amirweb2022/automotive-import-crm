import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: { vehicle: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() } } }));
import { createTemplate, parseWorkbook } from "./excel";
import { prisma } from "@/lib/prisma";

describe("vehicle import workbook", () => {
  it("creates a two-sheet template with Persian headers and text VIN", async () => {
    const bytes = await createTemplate();
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(bytes);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["خودروها", "راهنما"]);
    expect(workbook.worksheets[0].getCell("A2").value).toBe("1HGCM82633A004352");
    expect(workbook.worksheets[0].getCell("A2").numFmt).toBe("@");
  });
  it("rejects malformed VIN and classifies duplicate VIN in file", async () => {
    const ExcelJS = (await import("exceljs")).default; const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("خودروها");
    sheet.addRow(["شماره شاسی (VIN) *", "سازنده / برند *", "مدل *", "سال ساخت *", "رنگ بدنه", "یادداشت"]);
    sheet.addRow(["bad", "Honda", "Civic", 2020]); sheet.addRow(["1HGCM82633A004352", "Honda", "Accord", 2020]); sheet.addRow(["1HGCM82633A004352", "Honda", "Accord", 2020]);
    vi.mocked(prisma.vehicle.findMany).mockResolvedValue([] as never);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows.map((row) => row.classification)).toEqual(["INVALID", "DUPLICATE_IN_FILE", "DUPLICATE_IN_FILE"]);
    expect(prisma.vehicle.create).not.toHaveBeenCalled();
  });
  it("rejects missing required columns", async () => {
    const ExcelJS = (await import("exceljs")).default; const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("خودروها"); sheet.addRow(["VIN"]); sheet.addRow(["x"]);
    await expect(parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()))).rejects.toThrow();
  });
});
