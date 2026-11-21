import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

test("staff uploads, previews, confirms and receives a vehicle import receipt", async ({ page }) => {
  test.skip(!process.env.E2E_USERNAME || !process.env.E2E_PASSWORD, "Set E2E_USERNAME and E2E_PASSWORD for authenticated bulk import coverage.");
  await page.goto("/login");
  await page.getByLabel("نام کاربری").fill(process.env.E2E_USERNAME!);
  await page.getByLabel("گذرواژه").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "ورود" }).click();
  await page.goto("/vehicles/import");
  await expect(page.getByRole("heading", { name: "ورود گروهی خودروها" })).toBeVisible();

  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet("خودروها");
  sheet.addRow(["شماره شاسی (VIN) *", "سازنده / برند *", "مدل *", "سال ساخت *", "رنگ بدنه", "یادداشت"]);
  sheet.addRow([`1HGCM82633A${Date.now().toString().slice(-6)}`, "Honda", "Accord", 2020, "White", "E2E"]);
  const bytes = Buffer.from(await workbook.xlsx.writeBuffer());
  await page.locator('input[type="file"]').setInputFiles({ name: "vehicle-import.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: bytes });
  await page.getByRole("button", { name: "نمایش پیش‌نمایش" }).click();
  await expect(page.getByRole("heading", { name: "پیش‌نمایش فایل" })).toBeVisible();
  await expect(page.getByText("معتبر", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /تأیید ورود/ }).click();
  await expect(page.getByRole("status")).toContainText("ورود نهایی");
  await expect(page.getByRole("button", { name: "ورود انجام شد" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "سوابق ورود گروهی" })).toBeVisible();
});
