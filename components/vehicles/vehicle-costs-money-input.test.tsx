import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VehicleCosts } from "@/components/vehicles/vehicle-costs";
import { ToastProvider } from "@/components/ui/toast-provider";

describe("vehicle cost monetary submission", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST") return { ok: true, json: async () => ({ data: {} }) };
      if (url.includes("cost-categories")) return { ok: true, json: async () => ({ data: [{ id: "cat1", name: "حمل" }] }) };
      return { ok: true, json: async () => ({ data: { costs: [], totals: [] } }) };
    }));
  });
  afterEach(() => cleanup());

  it("submits an ungrouped ASCII decimal and closes with success feedback", async () => {
    const user = userEvent.setup();
    render(<ToastProvider><VehicleCosts vehicleId="vehicle-1" /></ToastProvider>);
    await waitFor(() => expect(screen.getByRole("button", { name: "ثبت هزینه" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "ثبت هزینه" }));
    const dialog = await screen.findByRole("dialog");
    const amount = within(dialog).getByLabelText("مبلغ") as HTMLInputElement;
    await user.type(amount, "25000000.1250");
    expect(amount.value).toBe("25,000,000.1250");
    fireEvent.submit(amount.closest("form")!);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ amount: "25000000.1250" });
    expect(screen.getByRole("status")).toHaveTextContent("هزینه با موفقیت ثبت شد.");
  });
});
