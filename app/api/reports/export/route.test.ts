import { beforeEach, describe, expect, it, vi } from "vitest";
const { authorized, authorizeAdminApi, getOverview, getDelays, exportRows } = vi.hoisted(() => ({ authorized: vi.fn(), authorizeAdminApi: vi.fn(), getOverview: vi.fn(), getDelays: vi.fn(), exportRows: vi.fn() }));
vi.mock("@/lib/transport/http", () => ({ authorized })); vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi })); vi.mock("@/lib/reports/service", () => ({ reportsService: { getOverview, getDelays } })); vi.mock("@/lib/reports/finance-service", () => ({ financeService: { exportRows } }));
import { GET } from "./route";
describe("report exports authorization", () => {
  beforeEach(() => { vi.clearAllMocks(); authorized.mockResolvedValue({ employee: { role: "EMPLOYEE" }, response: null }); authorizeAdminApi.mockResolvedValue({ employee: { role: "ADMIN" }, response: null }); });
  it("rejects unauthenticated operational exports before report reads", async () => { const response = Response.json({}, { status: 401 }); authorized.mockResolvedValueOnce({ response }); expect((await GET(new Request("http://local/api/reports/export?report=overview"))).status).toBe(401); expect(getOverview).not.toHaveBeenCalled(); });
  it("walks every operational result page and keeps the validated filters", async () => {
    getDelays.mockResolvedValueOnce({ items: [{ shipmentCaseId: "case-1", status: "AT_SEA", type: "stage", vehicles: [{ vehicle: { vin: "VIN-1" } }] }], pagination: { hasMore: true, nextPage: 2 } }).mockResolvedValueOnce({ items: [{ shipmentCaseId: "case-2", status: "AT_SEA", type: "stage", vehicles: [{ vehicle: { vin: "VIN-2" } }] }], pagination: { hasMore: false, nextPage: null } });
    const response = await GET(new Request("http://local/api/reports/export?report=delays&status=AT_SEA&format=csv"));
    const body = await response.text(); expect(response.status).toBe(200); expect(body).toContain("VIN-1"); expect(body).toContain("VIN-2"); expect(body).toContain("status"); expect(getDelays).toHaveBeenNthCalledWith(2, expect.objectContaining({ page: 2, pageSize: 100, status: "AT_SEA" }));
  });
  it("rejects finance exports for employees before reading ledger data", async () => { const response = Response.json({}, { status: 403 }); authorizeAdminApi.mockResolvedValueOnce({ response }); expect((await GET(new Request("http://local/api/reports/export?scope=finance"))).status).toBe(403); expect(exportRows).not.toHaveBeenCalled(); });
  it("returns a clear error instead of silently truncating exports over 5,000 rows", async () => {
    exportRows.mockResolvedValue(Array.from({ length: 5001 }, (_, index) => ({ vehicle: { vin: `VIN-${index}` }, category: { name: "Port" }, description: "fee", currency: "USD", amount: "1.0000", paidAmount: "0", outstandingAmount: "1.0000", paymentStatus: "UNPAID", incurredAt: new Date() })));
    const response = await GET(new Request("http://local/api/reports/export?scope=finance&format=csv"));
    expect(response.status).toBe(400); expect((await response.json()).error.code).toBe("EXPORT_LIMIT_EXCEEDED"); expect(exportRows).toHaveBeenCalledWith(expect.anything(), 5000);
  });
});
