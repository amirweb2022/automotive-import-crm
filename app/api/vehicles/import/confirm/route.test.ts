import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, confirmImport, cookies, ImportWorkflowError } = vi.hoisted(() => {
  class ImportWorkflowError extends Error {
    constructor(public code: "BATCH_NOT_FOUND" | "PREVIEW_TOKEN_INVALID", message: string, public status: number) {
      super(message);
    }
  }
  return { getCurrentEmployee: vi.fn(), confirmImport: vi.fn(), cookies: vi.fn(), ImportWorkflowError };
});

vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/vehicles/excel", () => ({ confirmImport, ImportWorkflowError }));
vi.mock("next/headers", () => ({ cookies }));

import { POST } from "./route";

describe("vehicle import confirmation API", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getCurrentEmployee.mockResolvedValue({ id: "employee-1" });
    cookies.mockResolvedValue({ get: () => undefined, delete: vi.fn() });
  });

  it("returns a server error when confirmation fails because of infrastructure", async () => {
    confirmImport.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(new Request("http://local/api/vehicles/import/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: "batch-1" }),
    }));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("IMPORT_FAILED");
  });

  it("executes confirmation and returns the persisted import receipt", async () => {
    const deleteCookie = vi.fn();
    cookies.mockResolvedValue({ get: () => ({ value: "preview-token" }), delete: deleteCookie });
    confirmImport.mockResolvedValue({ alreadyProcessed: false, imported: 3, skipped: 1, failed: 2, rejected: 3 });
    const response = await POST(new Request("http://local/api/vehicles/import/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: "batch-1" }),
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ data: { imported: 3, skipped: 1, failed: 2 } });
    expect(confirmImport).toHaveBeenCalledWith("batch-1", "preview-token", "employee-1");
    expect(deleteCookie).toHaveBeenCalledWith("vehicle_import_batch-1");
  });

  it("preserves client status for an invalid or expired preview token", async () => {
    confirmImport.mockRejectedValue(new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid", 400));

    const response = await POST(new Request("http://local/api/vehicles/import/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchId: "batch-1" }),
    }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("PREVIEW_TOKEN_INVALID");
  });
});
