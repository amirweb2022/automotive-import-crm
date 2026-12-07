import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, setCustomerVehiclesStatus } = vi.hoisted(() => ({
  getCurrentEmployee: vi.fn(), setCustomerVehiclesStatus: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/transport/service", () => ({ transportService: { setCustomerVehiclesStatus } }));

import { POST } from "./route";

describe("customer selected vehicle status route", () => {
  beforeEach(() => { vi.clearAllMocks(); getCurrentEmployee.mockResolvedValue({ id: "employee-1" }); });

  it("requires an authenticated employee before updating", async () => {
    getCurrentEmployee.mockResolvedValueOnce(null);
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ vehicleIds: ["vehicle-1"], status: "AT_SEA" }) }), { params: Promise.resolve({ id: "customer-1" }) });
    expect(response.status).toBe(401);
    expect(setCustomerVehiclesStatus).not.toHaveBeenCalled();
  });

  it("validates selected vehicles and delegates atomic ownership validation to the service", async () => {
    setCustomerVehiclesStatus.mockResolvedValueOnce({ updated: ["case-1"], unchanged: [], skipped: [] });
    const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ vehicleIds: ["vehicle-1", "vehicle-2"], status: "AT_SEA" }) }), { params: Promise.resolve({ id: "customer-1" }) });
    expect(response.status).toBe(200);
    expect(setCustomerVehiclesStatus).toHaveBeenCalledWith("customer-1", ["vehicle-1", "vehicle-2"], "AT_SEA", "employee-1", undefined);
  });

  it("rejects empty and duplicate selections", async () => {
    for (const vehicleIds of [[], ["vehicle-1", "vehicle-1"]]) {
      const response = await POST(new Request("http://local", { method: "POST", body: JSON.stringify({ vehicleIds, status: "AT_SEA" }) }), { params: Promise.resolve({ id: "customer-1" }) });
      expect(response.status).toBe(400);
    }
    expect(setCustomerVehiclesStatus).not.toHaveBeenCalled();
  });
});
