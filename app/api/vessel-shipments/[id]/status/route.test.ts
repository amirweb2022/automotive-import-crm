import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, changeStatus, VesselError } = vi.hoisted(() => {
  class MockVesselError extends Error {
    constructor(public code: string, message: string, public status = 409) { super(message); }
  }
  return { getCurrentEmployee: vi.fn(), changeStatus: vi.fn(), VesselError: MockVesselError };
});

vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/vessels/service", () => ({ vesselService: { changeStatus }, VesselError }));
import { PATCH } from "./route";

describe("PATCH /api/vessel-shipments/[id]/status", () => {
  beforeEach(() => { vi.clearAllMocks(); getCurrentEmployee.mockResolvedValue({ id: "employee-1" }); });

  it("returns the committed vessel and case transition as JSON", async () => {
    changeStatus.mockResolvedValue({ changed: 56, changedCaseIds: Array.from({ length: 56 }, (_, index) => `case-${index}`), skipped: [] });
    const response = await PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ status: "LOADED_ON_VESSEL" }) }), { params: Promise.resolve({ id: "vessel-1" }) });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ data: { changed: 56, skipped: [] } });
  });

  it("returns an unexpected database failure as a Persian JSON error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    changeStatus.mockRejectedValue(new Error("database failure"));
    const response = await PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ status: "LOADED_ON_VESSEL" }) }), { params: Promise.resolve({ id: "vessel-1" }) });
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error.message).toContain("ثبت وضعیت انجام نشد");
    expect(body.error.message).not.toContain("database failure");
    log.mockRestore();
  });

  it("returns a Persian JSON error for an invalid manifest transition", async () => {
    changeStatus.mockRejectedValue(new VesselError("INVALID_CASE_TRANSITION", "internal detail"));
    const response = await PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ status: "LOADED_ON_VESSEL" }) }), { params: Promise.resolve({ id: "vessel-1" }) });
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({ error: { code: "INVALID_CASE_TRANSITION", message: expect.stringContaining("هیچ تغییری ثبت نشد") } });
  });
});
