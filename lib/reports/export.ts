import ExcelJS from "exceljs";

export const MAX_REPORT_EXPORT_ROWS = 5000;
export function protectSpreadsheetText(value: unknown) {
  const text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  return /^[\s]*[=+@\-]/.test(text) ? `'${text}` : text;
}
export function csvCell(value: unknown) {
  const text = protectSpreadsheetText(value);
  return `"${text.replaceAll('"', '""')}"`;
}
export function createCsv(reportName: string, headers: string[], rows: unknown[][], generatedAt: string, filters: Record<string, unknown>) {
  const metadata = [["گزارش", reportName], ["زمان تولید", generatedAt], ["فیلترها", JSON.stringify(filters)]];
  return "\uFEFF" + [...metadata, headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
}
export async function createXlsx(name: string, headers: string[], rows: unknown[][], generatedAt: string, filters: Record<string, unknown>, vinColumn?: number) {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("گزارش", { views: [{ rightToLeft: true }] });
  sheet.addRows([["گزارش", name], ["زمان تولید", generatedAt], ["فیلترها", JSON.stringify(filters)], [], headers]);
  rows.forEach(values => sheet.addRow(values.map(value => protectSpreadsheetText(value))));
  sheet.getRow(5).font = { bold: true };
  sheet.columns = headers.map(() => ({ width: 22 }));
  sheet.getColumn(vinColumn === undefined ? 1 : vinColumn + 1).numFmt = "@";
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

