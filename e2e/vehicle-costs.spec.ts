import { test, expect } from "@playwright/test";

test("financial pages require a staff session", async ({ page }) => {
  await page.goto("/vehicles/not-a-real-vehicle");
  await expect(page).toHaveURL(/login/);
});

test("staff can create, edit, and settle a vehicle cost", async ({ page }) => {
  // Requires the existing authenticated E2E fixture and a seeded active category/vehicle.
  await page.goto("/vehicles");
  await page.getByRole("link", { name: /vehicle cost fixture VIN/i }).click();
  await page.getByLabel("شرح").fill("E2E port cost");
  await page.getByLabel("مبلغ").first().fill("125.5001");
  await page.getByLabel("تاریخ هزینه").fill("2026-11-22T10:00");
  await page.getByRole("button", { name: "ثبت هزینه" }).click();
  const row = page.locator(".cost-item").filter({ hasText: "E2E port cost" });
  await expect(row).toContainText("پرداخت‌نشده");
  await row.getByText("ویرایش هزینه").click();
  await row.getByLabel("شرح").fill("E2E corrected port cost");
  await row.getByLabel("دلیل اصلاح مالی").fill("Corrected test description");
  await row.getByRole("button", { name: "ذخیره اصلاح" }).click();
  await expect(row).toContainText("E2E corrected port cost");
  const amount = row.getByLabel("مبلغ").last();
  await amount.fill("25.5001");
  await row.getByLabel("تاریخ پرداخت").fill("2026-11-22T11:00");
  await row.getByRole("button", { name: "ثبت پرداخت" }).click();
  await expect(row).toContainText("پرداخت جزئی");
  await row.getByLabel("مبلغ").last().fill("100");
  await row.getByLabel("تاریخ پرداخت").fill("2026-11-22T12:00");
  await row.getByRole("button", { name: "ثبت پرداخت" }).click();
  await expect(row).toContainText("پرداخت‌شده");
  await expect(row).toContainText("125٫۵۰۰۱");
  await expect(row.getByText("Corrected test description")).toBeVisible();
});
