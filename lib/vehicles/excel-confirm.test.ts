import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
vi.mock("@/lib/prisma", () => ({ prisma: { vehicleImportBatch: { findFirst: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() }, vehicleImportRow: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn(), groupBy: vi.fn() }, vehicle: { findFirst: vi.fn(), create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() }, $transaction: vi.fn() } }));
import { prisma } from "@/lib/prisma";
import { confirmImport } from "./excel";

const validData = { chassisSuffix: "004352", manufacturer: "Honda", model: "Accord", modelYear: 2020, exteriorColor: null, notes: null };
const makeBatch = (overrides = {}) => ({ id: "b1", uploadedById: "e1", status: "PREVIEWED", previewTokenHash: createHash("sha256").update("token").digest("hex"), confirmedAt: null, totalRows: 1, importedRows: 0, rejectedRows: 0, ...overrides });
describe("confirm vehicle import", () => {
  beforeEach(() => { vi.resetAllMocks(); vi.mocked(prisma.vehicleImportRow.update).mockResolvedValue({} as never); });
  it("imports each valid row in its own transaction and finalizes row and batch outcomes", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch() as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r1", vehicleData: validData, outcome: "PENDING" }] as never);
    vi.mocked(prisma.vehicleImportRow.groupBy).mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }] as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      const tx = { $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]), $executeRaw: vi.fn().mockResolvedValue([{ value: 1n }]), vehicle: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "v1" }) }, vehicleImportRow: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn(), groupBy: vi.fn().mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }]) }, vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } };
      return (callback as unknown as (arg: unknown) => Promise<unknown>)(tx) as never;
    });
    const result = await confirmImport("b1", "token", "e1");
    expect(result).toMatchObject({ imported: 1, rejected: 0 });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { maxWait: 10_000, timeout: 30_000 });
    expect(prisma.vehicle.create).not.toHaveBeenCalled();
  });
  it("imports valid rows and finalizes invalid rows as rejected without replacing their validation errors", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch({ totalRows: 2 }) as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r-valid", vehicleData: validData, outcome: "PENDING" }] as never);
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => (callback as unknown as (arg: unknown) => Promise<unknown>)({ $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]), $executeRaw: vi.fn().mockResolvedValue([{ value: 1n }]), vehicle: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "v1" }) }, vehicleImportRow: { updateMany, groupBy: vi.fn().mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }, { outcome: "REJECTED", _count: { _all: 1 } }]) }, vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } }) as never);

    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ imported: 1, rejected: 1 });
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { batchId: "b1", outcome: "PENDING", classification: { in: ["INVALID", "DUPLICATE_IN_FILE", "DUPLICATE_IN_DATABASE"] } }, data: { outcome: "REJECTED" } }));
  });
  it("returns the stored receipt without claiming or importing a completed batch", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch({ status: "COMPLETED", importedRows: 1, rejectedRows: 1 }) as never);
    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ alreadyProcessed: true, imported: 1, rejected: 1 });
    expect(prisma.vehicleImportBatch.updateMany).not.toHaveBeenCalled();
  });
  it("leaves an active concurrent claim untouched", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch({ status: "PROCESSING" }) as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 0 } as never);
    vi.mocked(prisma.vehicleImportBatch.findUniqueOrThrow).mockResolvedValue(makeBatch({ status: "PROCESSING" }) as never);
    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ processing: true });
    expect(prisma.vehicleImportRow.findMany).not.toHaveBeenCalled();
  });
  it("resumes pending rows from a stale PROCESSING batch after interruption", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch({ status: "PROCESSING", processingStartedAt: new Date(Date.now() - 11 * 60_000), confirmedAt: new Date() }) as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r2", vehicleData: validData, outcome: "PENDING" }] as never);
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => (callback as unknown as (arg: unknown) => Promise<unknown>)({ $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]), $executeRaw: vi.fn().mockResolvedValue([{ value: 1n }]), vehicle: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "v2" }) }, vehicleImportRow: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn(), groupBy: vi.fn().mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }]) }, vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } }) as never);
    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ imported: 1, rejected: 0 });
    expect(prisma.vehicleImportRow.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { batchId: "b1", outcome: "PENDING", classification: "VALID" } }));
  });
  it("locks and rechecks the chassis inside the row transaction before importing", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch() as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r1", vin: "004352", vehicleData: validData, outcome: "PENDING" }] as never);
    vi.mocked(prisma.vehicleImportRow.groupBy).mockResolvedValue([{ outcome: "REJECTED", classification: "DUPLICATE_IN_DATABASE", _count: { _all: 1 } }] as never);
    const txRowUpdateMany = vi.fn().mockResolvedValue({ count: 1 });
    const txVehicleFindFirst = vi.fn().mockResolvedValue({ id: "preexisting-vehicle" });
    const txVehicleCreate = vi.fn();
    const advisoryLock = vi.fn().mockResolvedValue(1);
    vi.mocked(prisma.$transaction).mockImplementation(async callback => (callback as unknown as (tx: unknown) => Promise<unknown>)({
      $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]), $executeRaw: advisoryLock,
      vehicle: { findFirst: txVehicleFindFirst, create: txVehicleCreate },
      vehicleImportRow: { updateMany: txRowUpdateMany, groupBy: vi.fn().mockResolvedValue([{ outcome: "REJECTED", classification: "DUPLICATE_IN_DATABASE", _count: { _all: 1 } }]) },
      vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    }) as never);

    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ imported: 0, skipped: 1, failed: 0 });
    expect(advisoryLock).toHaveBeenCalledOnce();
    expect(txVehicleFindFirst).toHaveBeenCalledWith({ where: { vin: "004352" }, select: { id: true } });
    expect(txVehicleCreate).not.toHaveBeenCalled();
    expect(txRowUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ classification: "DUPLICATE_IN_DATABASE", outcome: "REJECTED" }) }));
  });
  it("records row-level database conflicts and continues with later rows", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch({ totalRows: 2 }) as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r1", vin: "004352", vehicleData: validData }, { id: "r2", vin: "004353", vehicleData: { ...validData, chassisSuffix: "004353" } }] as never);
    vi.mocked(prisma.vehicle.findFirst).mockResolvedValue({ id: "already-imported" } as never);
    let rowAttempt = 0;
    
    vi.mocked(prisma.$transaction).mockImplementation(async (callback) => {
      if (rowAttempt < 2) {
        const attempt = rowAttempt++;

        return (callback as unknown as (arg: unknown) => Promise<unknown>)({ $queryRaw: vi.fn().mockResolvedValue([{ value: 1n }]), $executeRaw: vi.fn().mockResolvedValue([{ value: 1n }]), vehicle: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockImplementation(() => { if (attempt === 0) throw new Prisma.PrismaClientKnownRequestError("Unique", { code: "P2002", clientVersion: "test" }); return Promise.resolve({ id: "v2" }); }) }, vehicleImportRow: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), groupBy: vi.fn().mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }]) }, vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } }) as never;
      }
      return (callback as unknown as (arg: unknown) => Promise<unknown>)({ vehicleImportRow: { updateMany: vi.fn().mockResolvedValue({ count: 1 }), groupBy: vi.fn().mockResolvedValue([{ outcome: "IMPORTED", _count: { _all: 1 } }]) }, vehicleImportBatch: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) } }) as never;
    });
    await expect(confirmImport("b1", "token", "e1")).resolves.toMatchObject({ imported: 1, rejected: 1 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    expect(prisma.vehicleImportRow.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "r1", outcome: { in: ["PENDING", "PROCESSING"] } }, data: expect.objectContaining({ outcome: "REJECTED", classification: "DUPLICATE_IN_DATABASE" }) }));
  });
  it("leaves the batch resumable when a row write fails unexpectedly", async () => {
    vi.mocked(prisma.vehicleImportBatch.findFirst).mockResolvedValue(makeBatch() as never);
    vi.mocked(prisma.vehicleImportBatch.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(prisma.vehicleImportRow.findMany).mockResolvedValue([{ id: "r1", vehicleData: validData, outcome: "PENDING" }] as never);
    vi.mocked(prisma.$transaction).mockRejectedValue(new Error("database unavailable"));

    await expect(confirmImport("b1", "token", "e1")).rejects.toThrow("database unavailable");
    expect(prisma.vehicleImportRow.updateMany).not.toHaveBeenCalled();
    expect(prisma.vehicleImportBatch.updateMany).toHaveBeenCalledTimes(3);
  });
});
