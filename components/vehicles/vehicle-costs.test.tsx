import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VehicleCosts } from "./vehicle-costs";

describe("vehicle cost panel Persian localization", () => {
  it("shows translated payment states and history actions", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("cost-categories")) return { ok: true, json: async () => ({ data: [] }) };
      return { ok: true, json: async () => ({ data: { costs: [{
        id: "cost-1", category: { id: "category-1", name: "حمل" }, description: "هزینه حمل", amount: "1200", currency: "IRR", incurredAt: "2026-11-26",
        paidAmount: "0", outstandingAmount: "1200", paymentStatus: "UNPAID", payments: [],
        history: [{ action: "CREATED", reason: "Cost recorded", occurredAt: "2026-11-26T08:00:00.000Z", actor: { fullName: "کارمند" } }],
      }], totals: [] } }) };
    }));
    render(<VehicleCosts vehicleId="vehicle-1"/>);
    await waitFor(() => expect(screen.getByText("پرداخت‌نشده")).toBeInTheDocument());
    expect(screen.getByText("ثبت هزینه", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText(/هزینه ثبت شد/)).toBeInTheDocument();
  });
});
