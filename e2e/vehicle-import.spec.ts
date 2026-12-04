import { expect, test } from "@playwright/test";

const describeImportWorkflow = process.env.E2E_USERNAME && process.env.E2E_PASSWORD ? test.describe : test.describe.skip;
describeImportWorkflow("vehicle Excel import workflow", () => {
  test("imports the actual manifest and verifies persisted vehicle, case, vessel, customer, and cost records", async ({ page }) => {
    test.setTimeout(900_000);
    const login = await page.request.post("/api/auth/login", {
      data: { username: process.env.E2E_USERNAME!, password: process.env.E2E_PASSWORD! },
    });
    expect(login.ok()).toBeTruthy();
    await page.goto("/vehicles/import");
    await page.waitForLoadState("networkidle");

    await page.getByLabel("نام شناور").fill(`Manifest E2E ${Date.now()}`);
    await page.getByLabel("واحد پول هزینه‌ها").selectOption("USD");
    await page.getByLabel("فایل XLSX").setInputFiles("manifest_ramesh14_shamsi.xlsx");
    const previewResponse = page.waitForResponse(response => response.url().includes("/api/vehicles/import/preview") && response.request().method() === "POST");
    await page.locator('input[type="file"]').locator("xpath=ancestor::form").locator('button[type="submit"]').click();
    const preview = await previewResponse;
    expect(preview.ok()).toBeTruthy();
    const previewData = (await preview.json()).data as { batchId: string; totalRows: number; validRows: number; skippedRows: number; invalidRows: number };
    expect(previewData).toMatchObject({ totalRows: 56, validRows: 56, skippedRows: 0, invalidRows: 0 });

    await expect(page.getByText("پیش‌نمایش فقط‌خواندنی (۵۶ ردیف)")).toBeVisible();
    await expect(page.getByText(/نامعتبر: ۰/)).toBeVisible();
    await page.locator("main button").last().click();
    let completion: { status: string; imported: number; skipped: number; failed: number } | null = null;
    for (let attempt = 0; attempt < 180; attempt++) {
      const response = await page.request.get(`/api/vehicles/import/status/${previewData.batchId}`, { timeout: 600_000 });
      expect(response.ok()).toBeTruthy();
      completion = (await response.json()).data;
      if (completion?.status === "COMPLETED") break;
      await page.waitForTimeout(5_000);
    }
    expect(completion).toMatchObject({ status: "COMPLETED", imported: 56, skipped: 0, failed: 0 });
    await expect(page.locator('[role="status"]').last()).toContainText(":", { timeout: 180_000 });

    const batchesResponse = await page.request.get("/api/vehicles/import/history");
    expect(batchesResponse.ok()).toBeTruthy();
    const batches = (await batchesResponse.json()).data as Array<{ id: string; filename: string; totalRows: number; status: string }>;
    const batch = batches.find(candidate => candidate.id === previewData.batchId);
    expect(batch).toBeDefined();
    expect(batch).toMatchObject({ totalRows: 56, status: "COMPLETED" });

    const detailsResponse = await page.request.get(`/api/vehicles/import/history/${batch!.id}`);
    expect(detailsResponse.ok()).toBeTruthy();
    const details = (await detailsResponse.json()).data as { importedRows: number; skippedRows: number; failedRows: number; rows: Array<{ outcome: string; classification: string; vehicleId: string | null }> };
    expect(details.rows).toHaveLength(56);
    expect(details.importedRows + details.skippedRows + details.failedRows).toBe(56);
    expect(details.rows.filter(row => row.classification === "INVALID")).toHaveLength(0);

    for (const row of details.rows.filter(candidate => candidate.outcome === "IMPORTED")) {
      expect(row.vehicleId).toBeTruthy();
      const vehicleResponse = await page.request.get(`/api/vehicles/${row.vehicleId}`);
      expect(vehicleResponse.ok()).toBeTruthy();
      const vehicle = (await vehicleResponse.json()).data;
      expect(vehicle.shipmentCases).toHaveLength(1);
      expect(vehicle.shipmentCases[0].statusHistory).toHaveLength(1);
      expect(vehicle.shipmentCases[0].vesselAssignments).toHaveLength(1);
      expect(vehicle.shipmentCases[0].vesselAssignments[0].vesselShipmentId).toBeTruthy();
      if (vehicle.customerRelationships.length) expect(vehicle.customerRelationships[0].customer.displayName).toBeTruthy();
      for (const cost of vehicle.costs) expect(cost.currency).toBe("USD");
    }
    await expect(page.locator("main button").last()).toBeDisabled();
  });
});
