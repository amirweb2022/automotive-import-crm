import { beforeEach, describe, expect, it, vi } from "vitest";
const { authorizeAdminApi, withTransaction } = vi.hoisted(() => ({ authorizeAdminApi: vi.fn(), withTransaction: vi.fn() }));
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/db", () => ({ newId: () => "audit-id", withTransaction }));
import { DELETE } from "./route";
const client = { query: vi.fn() };
const params = (kind: string, id: string) => ({ params: Promise.resolve({ kind, id }) });
describe("admin record deletion", () => {
  beforeEach(() => { vi.clearAllMocks(); authorizeAdminApi.mockResolvedValue({ employee: { id: "admin", role: "ADMIN" } }); client.query.mockReset(); withTransaction.mockImplementation((work:(client:typeof client)=>Promise<unknown>)=>work(client)); });
  it("audits and deletes an unreferenced vehicle in one transaction", async () => {
    client.query.mockResolvedValueOnce({ rows: [{ vin: "004352", manufacturer: "Honda", model: "Civic", model_year: 2020, audit_snapshot: { vin: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2020 } }], rowCount: 1 }).mockResolvedValueOnce({ rows: [{ count: "0" }], rowCount: 1 }).mockResolvedValueOnce({ rows: [], rowCount: 1 }).mockResolvedValueOnce({ rows: [{ id: "v1" }], rowCount: 1 });
    const response = await DELETE(new Request("http://local"), params("vehicles", "v1"));
    expect(response.status).toBe(200);expect(withTransaction).toHaveBeenCalledOnce();expect(client.query.mock.calls[2][0]).toContain("INSERT INTO record_deletions");expect(client.query.mock.calls[3][0]).toContain("DELETE FROM vehicles");
  });
  it("refuses to delete a vehicle with shipment history", async () => {
    client.query.mockResolvedValueOnce({ rows: [{ audit_snapshot: {} }], rowCount: 1 }).mockResolvedValueOnce({ rows: [{ count: "1" }], rowCount: 1 });
    const response = await DELETE(new Request("http://local"), params("vehicles", "v1"));
    expect(response.status).toBe(409);expect(client.query.mock.calls.some(([sql])=>String(sql).startsWith("DELETE FROM"))).toBe(false);
  });
  it("returns the authorization response without acquiring the database", async () => {
    const denied=Response.json({error:{code:"FORBIDDEN"}},{status:403});authorizeAdminApi.mockResolvedValue({response:denied});
    const response=await DELETE(new Request("http://local"),params("vehicles","v1"));expect(response.status).toBe(403);expect(withTransaction).not.toHaveBeenCalled();
  });
  it("blocks a legacy voyage record while that module is disabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_SEA_VOYAGES","false");const response=await DELETE(new Request("http://local"),params("voyages","voyage-1"));expect(response.status).toBe(404);expect(withTransaction).not.toHaveBeenCalled();vi.unstubAllEnvs();
  });
});
