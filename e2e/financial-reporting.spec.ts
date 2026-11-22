import { expect, test } from "@playwright/test";

test("ADMIN can view filtered financial reports and export CSV/XLSX", async ({ page }) => {
  test.skip(!process.env.E2E_ADMIN_USERNAME || !process.env.E2E_ADMIN_PASSWORD, "Set E2E_ADMIN_USERNAME and E2E_ADMIN_PASSWORD for authenticated finance coverage.");
  await page.goto("/login");
  await page.getByLabel("نام کاربری").fill(process.env.E2E_ADMIN_USERNAME!);
  await page.getByLabel("گذرواژه").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: /ورود/ }).click();
  await page.goto("/reports/finance");
  await expect(page.getByRole("heading", { name: "گزارش هزینه و پرداخت" })).toBeVisible();
  await expect(page.getByRole("link", { name: "خروجی CSV" })).toHaveAttribute("href", /scope=finance/);
  await expect(page.getByRole("link", { name: "خروجی Excel" })).toHaveAttribute("href", /scope=finance/);
});

test("EMPLOYEE cannot view financial report page or finance export", async ({ page, request }) => {
  test.skip(!process.env.E2E_EMPLOYEE_USERNAME || !process.env.E2E_EMPLOYEE_PASSWORD, "Set E2E_EMPLOYEE_USERNAME and E2E_EMPLOYEE_PASSWORD for employee authorization coverage.");
  await page.goto("/login");
  await page.getByLabel("نام کاربری").fill(process.env.E2E_EMPLOYEE_USERNAME!);
  await page.getByLabel("گذرواژه").fill(process.env.E2E_EMPLOYEE_PASSWORD!);
  await page.getByRole("button", { name: /ورود/ }).click();
  await page.goto("/reports/finance");
  await expect(page).toHaveURL(/\/$/);
  const response = await request.get("/api/reports/export?scope=finance&format=csv");
  expect(response.status()).toBe(403);
});
