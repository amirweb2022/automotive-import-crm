import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

test("staff uploads, previews, confirms and receives a vehicle import receipt", async ({ page }) => {
  test.skip(!process.env.E2E_USERNAME || !process.env.E2E_PASSWORD, "Set E2E_USERNAME and E2E_PASSWORD for authenticated bulk import coverage.");
  await page.goto("/login");
  await page.getByLabel("Ã™â€ Ã˜Â§Ã™â€¦ ÃšÂ©Ã˜Â§Ã˜Â±Ã˜Â¨Ã˜Â±Ã›Å’").fill(process.env.E2E_USERNAME!);
  await page.getByLabel("ÃšÂ¯Ã˜Â°Ã˜Â±Ã™Ë†Ã˜Â§ÃšËœÃ™â€¡").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯" }).click();
  await page.goto("/vehicles/import");
  await expect(page.getByRole("heading", { name: "Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯ ÃšÂ¯Ã˜Â±Ã™Ë†Ã™â€¡Ã›Å’ Ã˜Â®Ã™Ë†Ã˜Â¯Ã˜Â±Ã™Ë†Ã™â€¡Ã˜Â§" })).toBeVisible();

  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("Ã˜Â®Ã™Ë†Ã˜Â¯Ã˜Â±Ã™Ë†Ã™â€¡Ã˜Â§");
  const templateResponse = await page.request.get("/api/vehicles/import/template");
  expect(templateResponse.ok()).toBeTruthy();
  const template = new ExcelJS.Workbook();
  await template.xlsx.load(Buffer.from(await templateResponse.body()) as unknown as ExcelJS.Buffer);
  const templateSheet = template.getWorksheet("Ã˜Â®Ã™Ë†Ã˜Â¯Ã˜Â±Ã™Ë†Ã™â€¡Ã˜Â§");
  expect(templateSheet).toBeDefined();
  const headerValues = templateSheet!.getRow(1).values as unknown[];
  sheet.addRow(headerValues.slice(1) as ExcelJS.CellValue[]);
  // A timestamp suffix changes the VIN check digit; use a valid fixture instead.
  sheet.addRow(["1HGCM82633A004352", "Honda", "Accord", new Date().getFullYear(), "White", "E2E"]);
  const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
  await page.locator('input[type="file"]').setInputFiles({ name: "vehicle-import.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: bytes });
  await page.getByRole("button", { name: "Ã™â€ Ã™â€¦Ã˜Â§Ã›Å’Ã˜Â´ Ã™Â¾Ã›Å’Ã˜Â´Ã¢â‚¬Å’Ã™â€ Ã™â€¦Ã˜Â§Ã›Å’Ã˜Â´" }).click();
  await expect(page.getByRole("heading", { name: "Ã™Â¾Ã›Å’Ã˜Â´Ã¢â‚¬Å’Ã™â€ Ã™â€¦Ã˜Â§Ã›Å’Ã˜Â´ Ã™ÂÃ˜Â§Ã›Å’Ã™â€ž" })).toBeVisible();
  await expect(page.getByText("Ã™â€¦Ã˜Â¹Ã˜ÂªÃ˜Â¨Ã˜Â±", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Ã˜ÂªÃ˜Â£Ã›Å’Ã›Å’Ã˜Â¯ Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯/ }).click();
  await expect(page.getByRole("status")).toContainText("Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯ Ã™â€ Ã™â€¡Ã˜Â§Ã›Å’Ã›Å’");
  await expect(page.getByRole("button", { name: "Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯ Ã˜Â§Ã™â€ Ã˜Â¬Ã˜Â§Ã™â€¦ Ã˜Â´Ã˜Â¯" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Ã˜Â³Ã™Ë†Ã˜Â§Ã˜Â¨Ã™â€š Ã™Ë†Ã˜Â±Ã™Ë†Ã˜Â¯ ÃšÂ¯Ã˜Â±Ã™Ë†Ã™â€¡Ã›Å’" })).toBeVisible();
});
