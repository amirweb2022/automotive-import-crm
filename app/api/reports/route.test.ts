import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorized, getOverview, getShipments, getDelays, getStages, getSea, getLand, getClearance } = vi.hoisted(() => ({
  authorized: vi.fn(), getOverview: vi.fn(), getShipments: vi.fn(), getDelays: vi.fn(), getStages: vi.fn(), getSea: vi.fn(), getLand: vi.fn(), getClearance: vi.fn(),
}));

vi.mock("@/lib/transport/http", () => ({ authorized, transportErrorResponse: (error: unknown) => Response.json({ error: String(error) }, { status: 400 }) }));
vi.mock("@/lib/reports/service", () => ({ reportsService: { getOverview, getShipments, getDelays, getStages, getSea, getLand, getClearance } }));

import { GET } from "./route";

describe("GET /api/reports", () => {
  beforeEach(() => { vi.clearAllMocks(); authorized.mockResolvedValue({ employee: { role: "EMPLOYEE" }, response: null }); });

  it("rejects unauthenticated requests", async () => {
    const denied = Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 });
    authorized.mockResolvedValueOnce({ employee: null, response: denied });
    expect((await GET(new Request("http://local/api/reports"))).status).toBe(401);
    expect(getOverview).not.toHaveBeenCalled();
  });

  it("routes the selected report to its database service", async () => {
    getStages.mockResolvedValue({ summaries: [] });
    const response = await GET(new Request("http://local/api/reports?report=stages&windowDays=30"));
    expect(response.status).toBe(200);
    expect(getStages).toHaveBeenCalledWith(expect.objectContaining({ report: "stages", windowDays: 30 }));
  });

  it("routes filtered shipment reports through the shared operational service", async () => {
    getShipments.mockResolvedValue({ items: [], pagination: { total: 0 } });
    const response = await GET(new Request("http://local/api/reports?report=shipments&status=AT_SEA"));
    expect(response.status).toBe(200); expect(getShipments).toHaveBeenCalledWith(expect.objectContaining({ report: "shipments", status: "AT_SEA" }));
  });

  it("rejects malformed bounded filters", async () => {
    expect((await GET(new Request("http://local/api/reports?pageSize=101"))).status).toBe(400);
    expect(getOverview).not.toHaveBeenCalled();
  });
});
