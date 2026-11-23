import { beforeEach, describe, expect, it, vi } from "vitest";
const { authorizeAdminApi, list } = vi.hoisted(() => ({ authorizeAdminApi: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi })); vi.mock("@/lib/reports/finance-service", () => ({ financeService: { list } }));
vi.mock("@/lib/transport/http", () => ({ transportErrorResponse: () => Response.json({ error: { code: "INTERNAL_ERROR" } }, { status: 500 }) }));
import { GET } from "./route";
describe("GET finance report", () => {
  beforeEach(() => { vi.clearAllMocks(); authorizeAdminApi.mockResolvedValue({ employee: { role: "ADMIN" }, response: null }); });
  it("rejects EMPLOYEE before reading financial rows", async () => { const response = Response.json({}, { status: 403 }); authorizeAdminApi.mockResolvedValueOnce({ response, employee: null }); expect((await GET(new Request("http://local/api/reports/finance"))).status).toBe(403); expect(list).not.toHaveBeenCalled(); });
  it("validates and routes exact filters for ADMIN", async () => { list.mockResolvedValue({ totals: [] }); const response = await GET(new Request("http://local/api/reports/finance?currency=usd&status=UNPAID")); expect(response.status).toBe(200); expect(list).toHaveBeenCalledWith(expect.objectContaining({ currency: "USD", status: "UNPAID" })); });
});
