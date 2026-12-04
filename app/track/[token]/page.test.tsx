import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/customers/tracking", () => ({
  getCustomerTracking: vi.fn().mockResolvedValue({
    displayName: "مشتری نمونه",
    relationships: [
      { vehicle: { identifier: "VEH-1", manufacturer: "Toyota", model: "Corolla", modelYear: 2024, shipmentCases: [{ identifier: "CASE-1", status: "ARRIVED_BEHIND_FENCE", statusHistory: [{ occurredAt: new Date("2026-12-03T10:00:00Z") }], parkingHistory: [{ newValue: "پارکینگ الف" }] }] } },
      { vehicle: { identifier: "VEH-2", manufacturer: "Kia", model: "Sportage", modelYear: 2023, shipmentCases: [{ identifier: "CASE-2", status: "AT_SEA", statusHistory: [], parkingHistory: [] }] } },
      { vehicle: { identifier: "VEH-3", manufacturer: null, model: null, modelYear: null, shipmentCases: [] } },
    ],
  }),
}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));

import CustomerTrackingPage from "./page";

describe("public customer tracking page", () => {
  it("shows open cases and their own parking locations without internal links or controls", async () => {
    const page = await CustomerTrackingPage({ params: Promise.resolve({ token: "customer-token" }) });
    const html = renderToStaticMarkup(page);
    expect(html).toContain("VEH-1");
    expect(html).toContain("VEH-2");
    expect(html).not.toContain("VEH-3");
    expect(html).toContain("پارکینگ الف");
    expect(html).toContain("محل پارک هنوز مشخص نشده است");
    expect(html).not.toMatch(/<a\b|<button\b|داشبورد|ناوبری/);
    expect(html).not.toMatch(/notes|costs|payment/i);
    expect(html).toContain('dir="rtl"');
  });
});
