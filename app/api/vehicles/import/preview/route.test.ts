import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, parseWorkbook, savePreview, cookies } = vi.hoisted(() => ({
  getCurrentEmployee: vi.fn(),
  parseWorkbook: vi.fn(),
  savePreview: vi.fn(),
  cookies: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/vehicles/excel", () => ({
  MAX_IMPORT_BYTES: 1024,
  parseWorkbook,
  savePreview,
}));
vi.mock("next/headers", () => ({ cookies }));

import { POST } from "./route";

function uploadRequest() {
  const file = new File([new Uint8Array([1])], "vehicles.xlsx");
  Object.defineProperty(file, "arrayBuffer", { value: async () => new Uint8Array([1]).buffer });
  return {
    headers: new Headers(),
    formData: vi.fn().mockResolvedValue({ get: (key: string) => key === "file" ? file : key === "vesselName" ? "Test vessel" : key === "costCurrency" ? "IRR" : null }),
  } as unknown as Request;
}

describe("vehicle import preview API", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getCurrentEmployee.mockResolvedValue({ id: "employee-1" });
    parseWorkbook.mockResolvedValue([]);
    savePreview.mockResolvedValue({ batchId: "batch-1", previewToken: "token", rows: [] });
    cookies.mockResolvedValue({ set: vi.fn() });
  });

  it("reports importable and duplicate counts without an invalid-row count", async () => {
    const rows = [
      { excelRowNumber: 2, classification: "VALID" },
      { excelRowNumber: 3, classification: "DUPLICATE_IN_FILE" },
    ];
    parseWorkbook.mockResolvedValue(rows);
    savePreview.mockResolvedValue({ batchId: "batch-1", previewToken: "token", rows });

    const response = await POST(uploadRequest());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toMatchObject({ totalRows: 2, importableRows: 1, skippedRows: 1 });
    expect(body.data).not.toHaveProperty("invalidRows");
  });

  it("returns a server error when saving a valid preview fails", async () => {
    savePreview.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(uploadRequest());
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("IMPORT_PREVIEW_FAILED");
  });

  it("keeps malformed workbook errors as client errors", async () => {
    parseWorkbook.mockRejectedValue(new Error("invalid workbook"));

    const response = await POST(uploadRequest());
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("INVALID_WORKBOOK");
    expect(savePreview).not.toHaveBeenCalled();
  });
});
