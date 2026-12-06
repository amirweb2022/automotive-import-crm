import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";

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

    await page.getByLabel("Ù†Ø§Ù… Ø´Ù†Ø§ÙˆØ±").fill(`Manifest E2E ${Date.now()}`);
    await page.getByLabel("ÙˆØ§Ø­Ø¯ Ù¾ÙˆÙ„ Ù‡Ø²ÛŒÙ†Ù‡â€ŒÙ‡Ø§").selectOption("USD");
    await page.getByLabel("ÙØ§ÛŒÙ„ XLSX").setInputFiles("manifest_ramesh14_shamsi.xlsx");
    const previewResponse = page.waitForResponse(response => response.url().includes("/api/vehicles/import/preview") && response.request().method() === "POST");
    await page.locator('input[type="file"]').locator("xpath=ancestor::form").locator('button[type="submit"]').click();
    const preview = await previewResponse;
    expect(preview.ok()).toBeTruthy();
    const previewData = (await preview.json()).data as { batchId: string; totalRows: number; importableRows: number; skippedRows: number };
    expect(previewData).toMatchObject({ totalRows: 56, importableRows: 56, skippedRows: 0 });

    await expect(page.getByText("Ù¾ÛŒØ´â€ŒÙ†Ù…Ø§ÛŒØ´ ÙÙ‚Ø·â€ŒØ®ÙˆØ§Ù†Ø¯Ù†ÛŒ (ÛµÛ¶ Ø±Ø¯ÛŒÙ)")).toBeVisible();
    await expect(page.getByText(/Ù‚Ø§Ø¨Ù„ ÙˆØ±ÙˆØ¯: ÛµÛ¶/)).toBeVisible();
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
    expect(details.rows.filter(row => row.classification !== "VALID")).toHaveLength(0);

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

  test("imports arbitrary chassis strings, skips only in-batch duplicates, and accepts them again in a later batch", async ({ page }) => {
    test.setTimeout(300_000);
    const login = await page.request.post("/api/auth/login", {
      data: { username: process.env.E2E_USERNAME!, password: process.env.E2E_PASSWORD! },
    });
    expect(login.ok()).toBeTruthy();
    await page.goto("/vehicles/import");

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("\u0641\u0647\u0631\u0633\u062a \u062e\u0648\u062f\u0631\u0648\u0647\u0627");
    sheet.addRow([
      "\u0631\u062f\u06cc\u0641", "\u0646\u0627\u0645 \u062e\u0648\u062f\u0631\u0648", "\u0634\u0645\u0627\u0631\u0647 \u0634\u0627\u0633\u06cc",
      "\u0634\u0645\u0627\u0631\u0647 \u062a\u0644\u0641\u0646", "\u0646\u0627\u0645 \u0645\u0634\u062a\u0631\u06cc", "\u0633\u0627\u0644 \u0633\u0627\u062e\u062a",
      "\u0631\u0646\u06af", "\u062a\u0627\u0631\u06cc\u062e \u0648\u0631\u0648\u062f \u0628\u0647 \u0628\u0646\u062f\u0631 (\u0634\u0645\u0633\u06cc)",
      "\u0647\u0632\u06cc\u0646\u0647 \u0631\u06cc\u06a9\u0627\u0648\u0631\u06cc", "\u0645\u0642\u0635\u062f", "\u0647\u0632\u06cc\u0646\u0647 \u062d\u0645\u0644",
    ]);
    const chassisValues = ["JTMAB1234567A9B12", "AB12", "001234", "VIN12345678901234567890", "", "JTMAB1234567A9B12"];
    chassisValues.forEach((chassis, index) => sheet.addRow([index + 1, `Vehicle ${index + 1}`, chassis]));
    const fixture = Buffer.from(await workbook.xlsx.writeBuffer());

    async function uploadBatch(vesselName: string) {
      await page.locator('input[name="vesselName"]').fill(vesselName);
      await page.locator('select[name="costCurrency"]').selectOption("USD");
      await page.locator('input[name="file"]').setInputFiles({ name: "chassis-batch.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: fixture });
      const responsePromise = page.waitForResponse(response => response.url().includes("/api/vehicles/import/preview") && response.request().method() === "POST");
      await page.locator('input[name="file"]').locator("xpath=ancestor::form").locator('button[type="submit"]').click();
      const response = await responsePromise;
      expect(response.ok()).toBeTruthy();
      const preview = (await response.json()).data as { batchId: string; totalRows: number; importableRows: number; skippedRows: number };
      await page.locator("main button").last().click();
      let completion: { status: string; imported: number; skipped: number; failed: number } | null = null;
      for (let attempt = 0; attempt < 60; attempt++) {
        const status = await page.request.get(`/api/vehicles/import/status/${preview.batchId}`);
        expect(status.ok()).toBeTruthy();
        completion = (await status.json()).data;
        if (completion?.status === "COMPLETED") break;
        await page.waitForTimeout(1_000);
      }
      expect(completion?.status).toBe("COMPLETED");
      const detailsResponse = await page.request.get(`/api/vehicles/import/history/${preview.batchId}`);
      expect(detailsResponse.ok()).toBeTruthy();
      return { preview, completion, details: (await detailsResponse.json()).data as { rows: Array<{ chassisSuffix: string; classification: string; outcome: string }> } };
    }

    const first = await uploadBatch(`Chassis E2E ${Date.now()}`);
    expect(first.preview).toMatchObject({ totalRows: 6, importableRows: 5, skippedRows: 1 });
    expect(first.completion).toMatchObject({ imported: 5, skipped: 1, failed: 0 });
    expect(first.details.rows.map(row => [row.chassisSuffix, row.classification, row.outcome])).toEqual([
      ["7A9B12", "VALID", "IMPORTED"], ["AB12", "VALID", "IMPORTED"], ["001234", "VALID", "IMPORTED"],
      ["567890", "VALID", "IMPORTED"], ["", "VALID", "IMPORTED"], ["7A9B12", "DUPLICATE_IN_FILE", "REJECTED"],
    ]);

    const second = await uploadBatch(`Chassis E2E repeat ${Date.now()}`);
    expect(second.preview).toMatchObject({ totalRows: 6, importableRows: 5, skippedRows: 1 });
    expect(second.completion).toMatchObject({ imported: 5, skipped: 1, failed: 0 });
    expect(second.details.rows[0]).toMatchObject({ chassisSuffix: "7A9B12", classification: "VALID", outcome: "IMPORTED" });
  });
});
