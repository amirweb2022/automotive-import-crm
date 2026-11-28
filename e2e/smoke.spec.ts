import { expect, test } from "@playwright/test";

test("unauthenticated visitors are redirected to the Persian RTL login page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "ورود به راهبر" })).toBeVisible();
});
