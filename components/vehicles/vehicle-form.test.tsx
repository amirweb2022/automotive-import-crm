import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VehicleForm } from "./vehicle-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("vehicle intake related records", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("submits inline customer and optional shipment case in one intake request", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { id: "vehicle-1", shipmentCaseId: "case-1" } }) });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<VehicleForm />);

    const form = screen.getByRole("button", { name: /ثبت خودرو/ }).closest("form")!;
    fireEvent.change(form.querySelector('input[name="chassisSuffix"]')!, { target: { value: "004352" } });
    await user.click(screen.getByRole("button", { name: /ثبت مشتری جدید/ }));
    await user.type(screen.getByLabelText("نام مشتری"), "Buyer One");
    await user.type(screen.getByLabelText("شماره تماس"), "09121234567");
    await user.click(screen.getByRole("checkbox", { name: /هم‌زمان پرونده حمل باز شود/ }));
    await user.click(screen.getByRole("button", { name: /ثبت خودرو/ }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/vehicles/intake", expect.objectContaining({ method: "POST" })));
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(payload).toMatchObject({
      chassisSuffix: "004352",
      newCustomer: { type: "INDIVIDUAL", displayName: "Buyer One", phone: "09121234567" },
      createShipmentCase: true,
    });
    expect(payload.customerId).toBeUndefined();
  });
});
