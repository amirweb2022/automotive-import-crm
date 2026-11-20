import { Prisma } from "@/generated/prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./repository", () => ({ vehicleRepository: { create: vi.fn(), findById: vi.fn(), search: vi.fn() } }));
import { vehicleRepository } from "./repository";
import { DuplicateVinError, vehicleService } from "./service";

describe("vehicle service", () => {
  beforeEach(() => vi.resetAllMocks());
  it("creates valid data through the repository", async () => {
    vi.mocked(vehicleRepository.create).mockResolvedValue({ id: "v1" } as never);
    await expect(vehicleService.create({ vin: "1HGCM82633A004352", manufacturer: "Honda", model: "Accord", modelYear: 2020, exteriorColor: null, notes: null })).resolves.toMatchObject({ id: "v1" });
  });
  it("maps database unique constraint errors to duplicate VIN", async () => {
    vi.mocked(vehicleRepository.create).mockRejectedValue(new Prisma.PrismaClientKnownRequestError("Unique constraint", { code: "P2002", clientVersion: "7.0.2" }));
    await expect(vehicleService.create({ vin: "1HGCM82633A004352", manufacturer: "Honda", model: "Accord", modelYear: 2020, exteriorColor: null, notes: null })).rejects.toBeInstanceOf(DuplicateVinError);
  });
  it("retrieves a vehicle and forwards search filters", async () => {
    vi.mocked(vehicleRepository.findById).mockResolvedValue({ id: "v1" } as never);
    vi.mocked(vehicleRepository.search).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 0 } as never);
    await expect(vehicleService.get("v1")).resolves.toMatchObject({ id: "v1" });
    await vehicleService.search("honda", 1, 10);
    expect(vehicleRepository.search).toHaveBeenCalledWith("honda", 1, 10);
  });
});
