import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx } = vi.hoisted(() => {
  const tx = {
    vehicleImportRow: { updateMany: vi.fn(), groupBy: vi.fn() },
    vehicleImportBatch: { updateMany: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn(),
    vehicleImportBatch: { findFirst: vi.fn(), updateMany: vi.fn() },
    vehicleImportRow: { findMany: vi.fn() },
    vesselShipment: { create: vi.fn() },
    vesselShipmentStatusHistory: { create: vi.fn() },
  };
  return { prisma, tx };
});

vi.mock("@/lib/prisma", () => ({ prisma }));
import { confirmImport } from "./excel";

describe("Excel import vessel creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const token = "preview-token";
    prisma.vehicleImportBatch.findFirst.mockResolvedValue({
      id: "batch-1", uploadedById: "employee-1", status: "PREVIEWED", previewTokenHash: createHash("sha256").update(token).digest("hex"),
      vesselShipmentId: null, vesselName: "Ramesh 4", totalRows: 56, importedRows: 0, skippedRows: 0, failedRows: 0,
      rejectedRows: 0, confirmedAt: null, processingStartedAt: null, costCurrency: null,
    });
    prisma.vehicleImportBatch.updateMany.mockResolvedValue({ count: 1 });
    prisma.vehicleImportRow.findMany.mockResolvedValue([]);
    tx.vehicleImportRow.updateMany.mockResolvedValue({ count: 0 });
    tx.vehicleImportRow.groupBy.mockResolvedValue([{ outcome: "REJECTED", classification: "DUPLICATE_IN_DATABASE", _count: { _all: 56 } }]);
    tx.vehicleImportBatch.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(async callback => callback(tx));
  });

  it("does not create an empty vessel for a duplicate-only import batch", async () => {
    await expect(confirmImport("batch-1", "preview-token", "employee-1")).resolves.toMatchObject({ imported: 0, skipped: 56, failed: 0 });
    expect(prisma.vehicleImportRow.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { batchId: "batch-1", outcome: "PENDING", classification: "VALID" } }));
    expect(prisma.vesselShipment.create).not.toHaveBeenCalled();
    expect(prisma.vesselShipmentStatusHistory.create).not.toHaveBeenCalled();
  });
});
