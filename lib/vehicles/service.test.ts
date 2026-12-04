import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("./repository", () => ({ vehicleRepository: { create: vi.fn(), findById: vi.fn(), search: vi.fn() } }));
import { vehicleRepository } from "./repository";
import { vehicleService } from "./service";

describe("vehicle service", () => {
  beforeEach(() => vi.resetAllMocks());
  it("creates valid data through the repository", async () => {
    vi.mocked(vehicleRepository.create).mockResolvedValue({ id: "v1" } as never);
    await expect(vehicleService.create({ chassisSuffix: "004352", manufacturer: "Honda", model: "Accord", modelYear: 2020, exteriorColor: null, notes: null })).resolves.toMatchObject({ id: "v1" });
  });
  it("allows repeated six-digit chassis suffixes", async () => {
    vi.mocked(vehicleRepository.create).mockResolvedValue({ id: "v2" } as never);
    await expect(vehicleService.create({ chassisSuffix: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2021, exteriorColor: null, notes: null })).resolves.toMatchObject({ id: "v2" });
  });
  it("retrieves a vehicle and forwards search filters", async () => {
    vi.mocked(vehicleRepository.findById).mockResolvedValue({ id: "v1" } as never);
    vi.mocked(vehicleRepository.search).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 } as never);
    await expect(vehicleService.get("v1")).resolves.toMatchObject({ id: "v1" });
    await vehicleService.search("honda", 1, 10);
    expect(vehicleRepository.search).toHaveBeenCalledWith("honda", 1, 10, undefined, undefined);
  });
});
