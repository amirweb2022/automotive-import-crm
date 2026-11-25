import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

const describeImportWorkflow = process.env.E2E_USERNAME && process.env.E2E_PASSWORD ? test.describe : test.describe.skip;
describeImportWorkflow("vehicle Excel import workflow", () => {
test("staff uploads the canonical workbook, previews rows, confirms valid rows, and sees the receipt", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#username").fill(process.env.E2E_USERNAME!);
  await page.locator("#password").fill(process.env.E2E_PASSWORD!);
  await page.locator("form").getByRole("button").click();
  await page.goto("/vehicles/import");

  const templateResponse = await page.request.get("/api/vehicles/import/template");
  expect(templateResponse.ok()).toBeTruthy();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(await templateResponse.body()) as unknown as ExcelJS.Buffer);
  const sheet = workbook.getWorksheet("خودروها");
  expect(sheet).toBeDefined();
  sheet!.spliceRows(2, 1);
  sheet!.addRow(["bad"]);
  sheet!.addRow(["004352"]);
  sheet!.addRow(["004352"]);
  const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
  const uploadForm = page.locator('input[type="file"]').locator("xpath=ancestor::form");
  await page.locator('input[type="file"]').setInputFiles({ name: "vehicle-import.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: bytes });
  await uploadForm.getByRole("button").click();

  await expect(page.getByText("004352").first()).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: /تأیید ورود/ }).click();
  await expect(page.getByRole("status")).toContainText("2 خودرو وارد شد و 1 ردیف رد شد");
  await expect(page.getByText(/vehicle-import\.xlsx/)).toBeVisible();
});
});
