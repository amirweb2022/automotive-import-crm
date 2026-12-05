import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
const { query, client, db } = vi.hoisted(() => {
  const client={query:vi.fn()};
  const query=vi.fn();
  return {query,client,db:{newId:vi.fn(()=>"generated-id"),query,withTransaction:vi.fn(async (work:(client:typeof client)=>Promise<unknown>)=>work(client))}};
});
vi.mock("@/lib/db",()=>db);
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
    query.mockImplementation(async (sql:string) => sql.includes("vin=ANY") ? {rows:[{vin:"004352"}],rowCount:1} : {rows:[],rowCount:0});
    client.query.mockImplementation(async (sql:string, values:unknown[])=>sql.includes("INSERT INTO vehicle_import_rows")?{rows:[{id:"row-1",vin:"004352",classification:values[6],errors:JSON.parse(String(values[7]))}],rowCount:1}:{rows:[],rowCount:1});
    const rows = [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { chassisSuffix: "004352", manufacturer: null, model: "Accord", modelYear: null, exteriorColor: null, notes: null }, sourceValues: [null], classification: "VALID" as const, errors: {} }];
    const preview = await savePreview("cars.xlsx", "employee-1", rows);
    expect(preview.rows[0]).toMatchObject({ classification: "DUPLICATE_IN_DATABASE", vehicle: { model: "Accord" } });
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
    await savePreview("cars.xlsx","employee-1",[row],"Test vessel","IRR","٣٤");
    expect(HEADERS).toHaveLength(11);
    expect(insertValues).toContain("34");
  });
});
