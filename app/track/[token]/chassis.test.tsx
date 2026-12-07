import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/customers/tracking", () => ({
  getCustomerTracking: vi.fn().mockResolvedValue({
    displayName: "Customer",
    relationships: [
      { vehicle: { identifier: "VEH-1", vin: "00Ab-123", manufacturer: "Toyota", model: "Corolla", modelYear: 2024, shipmentCases: [{ identifier: "CASE-1", status: "AT_SEA", statusHistory: [], parkingHistory: [] }] } },
      { vehicle: { identifier: "VEH-2", vin: "", manufacturer: "Kia", model: "Sportage", modelYear: 2023, shipmentCases: [{ identifier: "CASE-2", status: "AT_SEA", statusHistory: [], parkingHistory: [] }] } },
    ],
  }),
}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));

import CustomerTrackingPage from "./page";

describe("public tracking chassis display", () => {
  it("shows the exact chassis text and a Persian placeholder for empty chassis", async () => {
    const page = await CustomerTrackingPage({ params: Promise.resolve({ token: "public-token" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain("شماره شاسی");
    expect(html).toContain("00Ab-123");
    expect(html).toContain("ثبت نشده");
    expect(html).not.toMatch(/<a\b|<button\b|VEHICLE-DB-ID/i);
    expect(html).toContain('dir="rtl"');
  });
});
