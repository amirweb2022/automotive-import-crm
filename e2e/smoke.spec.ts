import { expect, test } from "@playwright/test";

test("dashboard renders in Persian RTL", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "نمای کلی عملیات" })).toBeVisible();
});
