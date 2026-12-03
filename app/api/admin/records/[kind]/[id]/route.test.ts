import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizeAdminApi, tx, prisma } = vi.hoisted(() => {
  const tx = { vehicle: { findUnique: vi.fn(), delete: vi.fn() }, recordDeletion: { create: vi.fn() } };
  return { authorizeAdminApi: vi.fn(), tx, prisma: { $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)) } };
});
vi.mock("@/lib/auth/api", () => ({ authorizeAdminApi }));
vi.mock("@/lib/prisma", () => ({ prisma }));
import { DELETE } from "./route";

describe("admin record deletion", () => {
  beforeEach(() => { vi.clearAllMocks(); authorizeAdminApi.mockResolvedValue({ employee: { id: "admin", role: "ADMIN" } }); });
  it("deletes an unreferenced vehicle", async () => {
    tx.vehicle.findUnique.mockResolvedValue({ vin: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2020, _count: { shipmentCases: 0, customerRelationships: 0, costs: 0, smsEvents: 0, importRows: 0 } });
    const response = await DELETE(new Request("http://local"), { params: Promise.resolve({ kind: "vehicles", id: "v1" }) });
    expect(response.status).toBe(200); expect(tx.vehicle.delete).toHaveBeenCalledWith({ where: { id: "v1" } }); expect(tx.recordDeletion.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ entityType: "vehicle", entityId: "v1", actorId: "admin" }) }));
  });
  it("refuses to delete a vehicle with shipment history", async () => {
    tx.vehicle.findUnique.mockResolvedValue({ _count: { shipmentCases: 1, customerRelationships: 0, costs: 0, smsEvents: 0, importRows: 0 } });
    const response = await DELETE(new Request("http://local"), { params: Promise.resolve({ kind: "vehicles", id: "v1" }) });
    expect(response.status).toBe(409); expect(tx.vehicle.delete).not.toHaveBeenCalled();
  });
  it("returns the authorization response before touching the database", async () => {
    const denied = Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 }); authorizeAdminApi.mockResolvedValue({ response: denied });
    const response = await DELETE(new Request("http://local"), { params: Promise.resolve({ kind: "vehicles", id: "v1" }) });
    expect(response.status).toBe(403); expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it("blocks direct deletion of a transport module record while that module is disabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_SEA_VOYAGES", "false");
    const response = await DELETE(new Request("http://local"), { params: Promise.resolve({ kind: "voyages", id: "voyage-1" }) });
    expect(response.status).toBe(404);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
