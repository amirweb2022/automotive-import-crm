import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, confirmImport, cookies, query, ImportWorkflowError } = vi.hoisted(() => {
  class ImportWorkflowError extends Error {
    constructor(public code: "BATCH_NOT_FOUND" | "PREVIEW_TOKEN_INVALID", message: string, public status: number) {
      super(message);
    }
  }
  return { getCurrentEmployee: vi.fn(), confirmImport: vi.fn(), cookies: vi.fn(), query: vi.fn(), ImportWorkflowError };
});

vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/db", () => ({ query }));
vi.mock("@/lib/vehicles/excel", () => ({ confirmImport, ImportWorkflowError, MAX_IMPORT_BYTES: 1024, parseWorkbook: vi.fn(), persistConfirmedBatch: vi.fn() }));
vi.mock("next/headers", () => ({ cookies }));

import { POST } from "./route";

describe("vehicle import confirmation API", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getCurrentEmployee.mockResolvedValue({ id: "employee-1" });
    query.mockResolvedValue({ rowCount: 1 });
    cookies.mockResolvedValue({ get: () => undefined, delete: vi.fn() });
  });

  function request() {
    const file = new File(["xlsx"], "vehicles.xlsx");
    Object.defineProperty(file, "arrayBuffer", { value: async () => new Uint8Array([1]).buffer });
    return { formData: async () => ({ get: (key: string) => key === "batchId" ? "batch-1" : key === "file" ? file : null }) } as unknown as Request;
  }

  it("returns a server error when confirmation fails because of infrastructure", async () => {
    confirmImport.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("IMPORT_FAILED");
  });

  it("executes confirmation and returns the persisted import receipt", async () => {
    const deleteCookie = vi.fn();
    cookies.mockResolvedValue({ get: () => ({ value: "preview-token" }), delete: deleteCookie });
    confirmImport.mockResolvedValue({ alreadyProcessed: false, imported: 3, skipped: 1, failed: 2, rejected: 3 });
    const response = await POST(request());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ data: { imported: 3, skipped: 1, failed: 2 } });
    expect(confirmImport).toHaveBeenCalledWith("batch-1", "preview-token", "employee-1");
    expect(deleteCookie).toHaveBeenCalledWith("vehicle_import_batch-1");
  });

  it("preserves client status for an invalid or expired preview token", async () => {
    confirmImport.mockRejectedValue(new ImportWorkflowError("PREVIEW_TOKEN_INVALID", "Preview token invalid", 400));

    const response = await POST(request());
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("PREVIEW_TOKEN_INVALID");
  });
});
