import { describe, expect, it } from "vitest";
import { createCsv, createXlsx, protectSpreadsheetText } from "./export";
describe("report exports", () => {
  it("uses UTF-8 BOM, proper quotes, and formula injection protection", () => {
    const csv = createCsv("Shipment report", ["VIN", "description"], [["001", "=1+1,hello\n\"quoted\""]], "now", { vin: "001" });
    expect(csv.charCodeAt(0)).toBe(0xfeff); expect(csv).toContain("\"'=1+1,hello\n\"\"quoted\"\"\"");
  });
  it("protects formula prefixes", () => expect(protectSpreadsheetText("  =1+1")).toBe("'  =1+1"));
  it("writes VIN and exact monetary strings as text and enables RTL", async () => {
    const bytes = await createXlsx("Finance", ["VIN", "Amount"], [["00123456789012345", "123456789012345678.1234"]], "now", {}, 0);
    const ExcelJS = (await import("exceljs")).default; const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(bytes);
    const sheet = workbook.worksheets[0]; expect(sheet.views[0].rightToLeft).toBe(true); expect(sheet.getCell("A6").value).toBe("00123456789012345"); expect(sheet.getCell("B6").value).toBe("123456789012345678.1234");
  });
});
