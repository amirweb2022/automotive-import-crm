import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee } = vi.hoisted(() => ({ getCurrentEmployee: vi.fn().mockResolvedValue({ id: "test-employee", role: "ADMIN" }) }));
vi.mock("@/lib/vehicles/service", () => ({ vehicleService: { create: vi.fn(), search: vi.fn(), get: vi.fn() } }));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
import { vehicleService } from "@/lib/vehicles/service";
import { GET, POST } from "./route";

describe("vehicle API", () => {
  beforeEach(() => { vi.resetAllMocks(); getCurrentEmployee.mockResolvedValue({ id: "test-employee", role: "ADMIN" }); });
  it("returns search results", async () => {
    vi.mocked(vehicleService.search).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 } as never);
    const response = await GET(new Request("http://local/api/vehicles?q=honda"));
    expect(response.status).toBe(200);
    expect(vehicleService.search).toHaveBeenCalledWith("honda", 1, 10, undefined, undefined, { vesselName: undefined, partNumber: undefined });
  });
  it("creates a vehicle with an unrestricted chassis string", async () => {
    vi.mocked(vehicleService.create).mockResolvedValue({ id: "vehicle-1" } as never);
    const chassisSuffix = "JTMAB1234567A9B12-EXTRA";
    const response = await POST(new Request("http://local/api/vehicles", { method: "POST", body: JSON.stringify({ chassisSuffix, manufacturer: "Honda", model: "Accord", modelYear: 2020 }) }));
    expect(response.status).toBe(201);
    expect(vehicleService.create).toHaveBeenCalledWith(expect.objectContaining({ chassisSuffix }));
  });
  it("creates a vehicle when optional attributes are blank", async () => {
    vi.mocked(vehicleService.create).mockResolvedValue({ id: "vehicle-1" } as never);
    const response = await POST(new Request("http://local/api/vehicles", { method: "POST", body: JSON.stringify({ chassisSuffix: "004352", manufacturer: "", model: "", modelYear: "", exteriorColor: "", notes: "" }) }));
    expect(response.status).toBe(201);
    expect(vehicleService.create).toHaveBeenCalledWith({ chassisSuffix: "004352", manufacturer: null, model: null, modelYear: null, exteriorColor: null, notes: null });
  });
  it("returns not found when a valid vehicle is absent", async () => {
    vi.mocked(vehicleService.get).mockResolvedValue(null as never);
    const { GET: getDetail } = await import("./[id]/route");
    const response = await getDetail(new Request("http://local/api/vehicles/absent"), { params: Promise.resolve({ id: "absent" }) });
    expect(response.status).toBe(404);
  });
});
