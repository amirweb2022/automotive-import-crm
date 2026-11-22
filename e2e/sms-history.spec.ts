import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import "tsconfig-paths/register";
import { prisma } from "../lib/prisma";
import { transportService } from "../lib/transport/service";
import { Pool } from "pg";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("نام کاربری").fill(process.env.E2E_ADMIN_USERNAME ?? "admin");
  await page.getByLabel("گذرواژه").fill(process.env.E2E_ADMIN_PASSWORD ?? "");
  await page.getByRole("button", { name: /ورود/ }).click();
  await expect(page).not.toHaveURL(/login/);
}
async function api<T>(request: APIRequestContext, path: string, method: "GET" | "POST" | "PATCH", data?: unknown): Promise<T> {
  const response = await request.fetch(path, { method, data });
  expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBeTruthy();
  const body = await response.json(); return body.data as T;
}

test("SMS outbox snapshots eligible transitions and never sends", async ({ page, request }) => {
  await login(page);
  const tag = `sms-e2e-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const vin = `${tag.replace(/[^A-Z0-9]/gi, "").toUpperCase().padEnd(17, "X").slice(0, 17)}`;
  let templateId: string | undefined;
  const vehicleIds: string[] = [];
  const customerIds: string[] = [];
  const caseIds: string[] = [];
  try {
    const customer = await api<{ id: string }>(request, "/api/customers", "POST", { type: "INDIVIDUAL", displayName: tag, phone: "+989121234567" });
    customerIds.push(customer.id);
    const vehicle = await api<{ id: string }>(request, "/api/vehicles", "POST", { vin, manufacturer: "E2E", model: "SMS", modelYear: 2026 });
    vehicleIds.push(vehicle.id);
    await api(request, `/api/vehicles/${vehicle.id}/customer`, "POST", { customerId: customer.id, changeReason: tag });
    const shipment = await api<{ id: string }>(request, "/api/shipment-cases", "POST", { vehicleId: vehicle.id });
    caseIds.push(shipment.id);
    const template = await api<{ id: string; version: number }>(request, "/api/sms/templates", "POST", { eventType: "LOADED_ON_VESSEL", name: tag, body: "Test {{customerName}} {{vehicleIdentifier}} {{shipmentStatus}} {{eventDate}}", isActive: false });
    templateId = template.id;
    await api(request, `/api/sms/templates/${template.id}`, "PATCH", { action: "activate" });

    const transition = await request.post(`/api/shipment-cases/${shipment.id}/status`, { data: { status: "LOADED_ON_VESSEL", reason: tag } });
    expect(transition.ok()).toBeTruthy();
    const repeats = await Promise.all([1, 2].map(() => request.post(`/api/shipment-cases/${shipment.id}/status`, { data: { status: "LOADED_ON_VESSEL", reason: tag } })));
    expect(repeats.every(response => !response.ok())).toBe(true);

    const list = await api<{ items: Array<{ id: string; recipientPhone: string; renderedMessage: string; status: string; templateVersion: number }> }>(request, `/api/sms/events?q=${vin}`, "GET");
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ recipientPhone: "+989121234567", status: "PENDING", templateVersion: template.version });
    expect(list.items[0].renderedMessage).toContain(tag);
    expect(list.items[0].renderedMessage).toContain(vin);
    await api(request, `/api/sms/templates/${template.id}`, "PATCH", { action: "deactivate" });
    const replacementCustomer = await api<{ id: string }>(request, "/api/customers", "POST", { type: "INDIVIDUAL", displayName: `${tag}-replacement`, phone: "+989121234569" });
    customerIds.push(replacementCustomer.id);
    await api(request, `/api/vehicles/${vehicle.id}/customer`, "POST", { customerId: replacementCustomer.id, changeReason: `${tag}-reassignment` });
    const detail = await api<{ recipientPhone: string; renderedMessage: string; attempts: unknown[] }>(request, `/api/sms/events/${list.items[0].id}`, "GET");
    expect(detail.recipientPhone).toBe("+989121234567");
    expect(detail.renderedMessage).toBe(list.items[0].renderedMessage);
    expect(detail.attempts).toHaveLength(0);
    const templateV2 = await api<{ version: number }>(request, "/api/sms/templates", "POST", { eventType: "LOADED_ON_VESSEL", name: `${tag}-v2`, body: "Edited {{customerName}}", isActive: false });
    expect(templateV2.version).toBeGreaterThan(template.version);
    const versions = await api<Array<{id:string;name:string}>>(request, "/api/sms/templates", "GET");
    const historyAfterEdit = await api<{ renderedMessage: string; templateVersion: number }>(request, `/api/sms/events/${list.items[0].id}`, "GET");
    expect(historyAfterEdit).toMatchObject({ renderedMessage: detail.renderedMessage, templateVersion: template.version });
    await page.goto(`/sms?q=${vin}`);
    await expect(page.getByRole("link", { name: vin })).toBeVisible();
    await expect(page.getByText("در صف پایگاه داده").first()).toBeVisible();

    const noCustomerVehicle = await api<{ id: string }>(request, "/api/vehicles", "POST", { vin: `${vin.slice(0, 16)}Y`, manufacturer: "E2E", model: "SMS", modelYear: 2026 });
    vehicleIds.push(noCustomerVehicle.id);
    const noCustomerCase = await api<{ id: string }>(request, "/api/shipment-cases", "POST", { vehicleId: noCustomerVehicle.id });
    caseIds.push(noCustomerCase.id);
    const parallelTransitions = await Promise.all([1, 2].map(() => request.post(`/api/shipment-cases/${noCustomerCase.id}/status`, { data: { status: "LOADED_ON_VESSEL" } })));
    expect(parallelTransitions.filter(response => response.ok())).toHaveLength(1);
    const skippedCustomer = await api<{ items: Array<{ status: string; skipReason: string }> }>(request, `/api/sms/events?q=${vin.slice(0, 16)}Y`, "GET");
    expect(skippedCustomer.items[0]).toMatchObject({ status: "SKIPPED", skipReason: "NO_ACTIVE_CUSTOMER" });

    const noTemplateVehicle = await api<{ id: string }>(request, "/api/vehicles", "POST", { vin: `${vin.slice(0, 16)}Z`, manufacturer: "E2E", model: "SMS", modelYear: 2026 });
    vehicleIds.push(noTemplateVehicle.id);
    const noTemplateCustomer = await api<{ id: string }>(request, "/api/customers", "POST", { type: "INDIVIDUAL", displayName: `${tag}-no-template`, phone: "+989121234568" });
    customerIds.push(noTemplateCustomer.id);
    await api(request, `/api/vehicles/${noTemplateVehicle.id}/customer`, "POST", { customerId: noTemplateCustomer.id, changeReason: tag });
    const noTemplateCase = await api<{ id: string }>(request, "/api/shipment-cases", "POST", { vehicleId: noTemplateVehicle.id });
    caseIds.push(noTemplateCase.id);
    await request.post(`/api/shipment-cases/${noTemplateCase.id}/status`, { data: { status: "LOADED_ON_VESSEL" } });
    const skippedTemplate = await api<{ items: Array<{ id: string; status: string; skipReason: string; recipientPhone: string }> }>(request, `/api/sms/events?q=${vin.slice(0, 16)}Z`, "GET");
    expect(skippedTemplate.items[0]).toMatchObject({ status: "SKIPPED", skipReason: "NO_ACTIVE_TEMPLATE", recipientPhone: "+989121234568" });
    await api(request, `/api/sms/templates/${template.id}`, "PATCH", { action: "activate" });
    const afterActivation = await api<{ items: Array<{ id: string; status: string }> }>(request, `/api/sms/events?q=${vin.slice(0, 16)}Z`, "GET");
    expect(afterActivation.items).toHaveLength(1);
    expect(afterActivation.items[0]).toMatchObject({ id: skippedTemplate.items[0].id, status: "SKIPPED" });
    const rollbackVehicle = await api<{ id: string }>(request, "/api/vehicles", "POST", { vin: `${vin.slice(0, 14)}123`, manufacturer: "E2E", model: "SMS", modelYear: 2026 });
    vehicleIds.push(rollbackVehicle.id);
    const rollbackCase = await api<{ id: string }>(request, "/api/shipment-cases", "POST", { vehicleId: rollbackVehicle.id });
    caseIds.push(rollbackCase.id);
    const meResponse = await request.get("/api/auth/me");
    const meBody = await meResponse.json() as { data: { id: string } };
    await expect(prisma.$transaction(async tx => { await transportService.transitionInTransaction(tx, rollbackCase.id, "LOADED_ON_VESSEL", meBody.data.id); throw new Error("forced rollback"); })).rejects.toThrow("forced rollback");
    expect(await prisma.smsEvent.count({ where: { shipmentCaseId: rollbackCase.id } })).toBe(0);
    expect((await prisma.shipmentCase.findUniqueOrThrow({ where: { id: rollbackCase.id } })).status).toBe("RECEIVED_IN_DUBAI");
    expect(await request.get("/api/sms/events?page=1&pageSize=5")).toBeTruthy();
  } finally {
    // Cleanup uses only IDs and names created by this isolated run.
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query('DELETE FROM "sms_attempts" WHERE "sms_event_id" IN (SELECT "id" FROM "sms_events" WHERE "shipment_case_id" = ANY($1::text[]))', [caseIds]);
      await client.query('DELETE FROM "sms_events" WHERE "shipment_case_id" = ANY($1::text[])', [caseIds]);
      await client.query('DELETE FROM "shipment_status_history" WHERE "shipment_case_id" = ANY($1::text[])', [caseIds]);
      await client.query('DELETE FROM "clearance_responsibility_history" WHERE "shipment_case_id" = ANY($1::text[])', [caseIds]);
      await client.query('DELETE FROM "shipment_cases" WHERE "id" = ANY($1::text[])', [caseIds]);
      await client.query('DELETE FROM "vehicle_customer_relationships" WHERE "vehicle_id" = ANY($1::text[])', [vehicleIds]);
      await client.query('DELETE FROM "vehicles" WHERE "id" = ANY($1::text[])', [vehicleIds]);
      await client.query('DELETE FROM "customers" WHERE "id" = ANY($1::text[])', [customerIds]);
      await client.query('DELETE FROM "sms_templates" WHERE "name" LIKE $1', [`${tag}%`]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); await pool.end(); await prisma.$disconnect(); }
  }
});
