import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentEmployee, list } = vi.hoisted(() => ({ getCurrentEmployee: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentEmployee }));
vi.mock("@/lib/costs/service", () => ({ costService: { list } }));
vi.mock("@/lib/costs/http", () => ({ costErrorResponse: () => Response.json({ error: { code: "INTERNAL_ERROR" } }, { status: 500 }) }));

import { GET } from "./route";

describe("vehicle cost CSV export", () => {
  beforeEach(() => { vi.clearAllMocks(); getCurrentEmployee.mockResolvedValue({ id: "employee-1" }); });

  it("uses Persian headers and localized payment status while preserving grouped money values", async () => {
    list.mockResolvedValue({
      vehicle: { vin: "000123" },
      costs: [{
        category: { name: "گمرک" }, description: "هزینه بندر", currency: "USD", amount: { toString: () => "120.00" },
        paidAmount: { toString: () => "20.00" }, outstandingAmount: { toString: () => "100.00" }, paymentStatus: "PARTIALLY_PAID",
        incurredAt: new Date("2026-11-20T00:00:00Z"), payments: [{ paidAt: new Date("2026-11-21T00:00:00Z") }],
      }],
    });
    const response = await GET(new Request("http://local/api/vehicles/vehicle-1/costs/export"), { params: Promise.resolve({ id: "vehicle-1" }) });
    const csv = await response.text();
    expect(csv).toContain("شماره شاسی");
    expect(csv).toContain("پرداخت ناقص");
    expect(csv).toContain("000123");
    expect(csv).toContain("100.00");
  });
});
