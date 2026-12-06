import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
const { query, client, db } = vi.hoisted(() => {
  const client={query:vi.fn()};
  const query=vi.fn();
  return {query,client,db:{newId:vi.fn(() => "generated-id"),query,withTransaction:vi.fn(async (work:(client:typeof client)=>Promise<unknown>)=>work(client))}};
});
vi.mock("@/lib/db",()=>db);
import { createTemplate, HEADERS, parseWorkbook, persistConfirmedBatch } from "./excel";

const sheetName = "\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627";

describe("Persian manifest import", () => {
  it("reads the canonical worksheet and preserves all eleven source values", async () => {
    const rows = await parseWorkbook(await readFile("manifest_ramesh14_shamsi.xlsx"));
    expect(HEADERS).toHaveLength(11);
    expect(rows).toHaveLength(56);
    expect(rows[0]).toMatchObject({ chassisSuffix: "415776", classification: "VALID" });
    expect(rows[0].sourceValues).toHaveLength(11);
    expect(rows[1]).toMatchObject({ chassisSuffix: "724646", classification: "VALID" });
    expect(rows.filter(row => row.classification === "VALID")).toHaveLength(56);
    expect(rows.filter(row => [6, 21, 24, 45, 55].includes(row.excelRowNumber)).map(row => [row.excelRowNumber, row.chassisSuffix])).toEqual([
      [6, "Y13323"], [21, "N32682"], [24, "F07500"], [45, "D63501"], [55, "U23337"],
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
    expect(workbook.worksheets.map(sheet => sheet.name)).toEqual([sheetName]);
    expect(workbook.worksheets[0].getRow(1).values.slice(1)).toEqual([...HEADERS]);
  });

  it("extracts the final six displayed characters without VIN format rules", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName);
    sheet.addRow([...HEADERS]);
    const chassis = ["JTMAB123456789012", "JTMAB1234567A9B12", "ABC123456", "AB12", "001234", "ABCDEF", "12AB34", "VIN-12345678901234567890", "A😀BCDEF"];
    chassis.forEach((value, index) => sheet.addRow([index + 1, "Honda", value]));
    sheet.addRow([9, "Honda", 123]);
    sheet.getCell("C11").numFmt = "000000";
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows.map(row => row.chassisSuffix)).toEqual(["789012", "7A9B12", "123456", "AB12", "001234", "ABCDEF", "12AB34", "567890", "😀BCDEF", "000123"]);
    expect(rows.every(row => row.classification === "VALID")).toBe(true);
    expect(rows[9].sourceValues?.[2]).toBe("000123");
  });

  it("accepts blank chassis strings and skips only later exact duplicates", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName);
    sheet.addRow([...HEADERS]);
    sheet.addRow([1, "Honda", "ab12cd"]);
    sheet.addRow([2, "Honda", "AB12CD"]);
    sheet.addRow([3, "Honda", "ab12cd"]);
    sheet.addRow([4, "Honda", null]);
    sheet.addRow([5, "Honda", ""]);
    const rows = await parseWorkbook(Buffer.from(await workbook.xlsx.writeBuffer()));
    expect(rows.map(row => [row.chassisSuffix, row.classification])).toEqual([
      ["ab12cd", "VALID"], ["AB12CD", "VALID"], ["ab12cd", "DUPLICATE_IN_FILE"], ["", "VALID"], ["", "DUPLICATE_IN_FILE"],
    ]);
  });

  it("allows a chassis value already stored by an earlier import batch", async () => {
    query.mockImplementation(async () => ({rows:[{vin:"004352"}],rowCount:1}));
    client.query.mockImplementation(async (sql:string, values:unknown[])=>sql.includes("INSERT INTO vehicle_import_rows")?{rows:[{id:"row-1",vin:"004352",classification:values[6],errors:JSON.parse(String(values[7]))}],rowCount:1}:{rows:[],rowCount:1});
    const rows = [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { chassisSuffix: "004352", manufacturer: null, model: "Accord", modelYear: null, exteriorColor: null, notes: null }, sourceValues: [null], classification: "VALID" as const, errors: {} }];
    const preview = await persistConfirmedBatch("cars.xlsx", "employee-1", rows);
    expect(preview.rows[0]).toMatchObject({ classification: "VALID", vehicle: { model: "Accord" } });
    expect(query).not.toHaveBeenCalled();
  });

  it("normalizes the optional part into staged import data without changing workbook columns", async () => {
    let insertValues:unknown[]=[];
    query.mockImplementation(async () => ({rows:[],rowCount:0}));
    client.query.mockImplementation(async (sql:string, values:unknown[]) => {
      if(sql.includes("INSERT INTO vehicle_import_batches"))insertValues=values;
      if(sql.includes("INSERT INTO vehicle_import_rows"))return {rows:[{id:"row-1",vin:"004352",classification:"VALID",errors:{}}],rowCount:1};
      return {rows:[],rowCount:1};
    });
    const row={excelRowNumber:2,chassisSuffix:"004352",vehicle:{chassisSuffix:"004352",manufacturer:null,model:null,modelYear:null,exteriorColor:null,notes:null},sourceValues:[],classification:"VALID" as const,errors:{}};
    await persistConfirmedBatch("cars.xlsx","employee-1",[row],"Test vessel","IRR","\u06f3\u06f4");
    expect(HEADERS).toHaveLength(11);
    expect(insertValues).toContain("34");
  });
});
