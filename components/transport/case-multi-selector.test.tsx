import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CaseMultiSelector } from "./case-multi-selector";

const cases = [
  { id: "case-1", vehicleId: "vehicle-1", vehicle: { vin: "001234", manufacturer: "Honda", model: "Accord" } },
  { id: "case-2", vehicleId: "vehicle-2", vehicle: { vin: "001234", manufacturer: "Toyota", model: "Camry" } },
];

describe("CaseMultiSelector", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("searches by chassis, selects multiple distinct vehicles, and allows individual removal", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: cases } }) });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<CaseMultiSelector name="shipmentCaseIds" label="Vehicles" />);

    await user.type(screen.getByRole("searchbox"), "001234");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("q=001234")));
    const first = await screen.findByRole("option", { name: /001234.*Honda.*Accord/ });
    const second = screen.getByRole("option", { name: /001234.*Toyota.*Camry/ });
    await user.click(first);
    await user.click(second);

    const selected = screen.getByRole("list", { name: "خودروهای انتخاب‌شده" });
    expect(within(selected).getAllByRole("listitem")).toHaveLength(2);
    expect(document.querySelectorAll('input[name="shipmentCaseIds"]')).toHaveLength(2);
    expect(within(selected).getAllByRole("button", { name: "حذف" })).toHaveLength(2);

    await user.click(within(selected).getAllByRole("button", { name: "حذف" })[0]);
    expect(document.querySelectorAll('input[name="shipmentCaseIds"]')).toHaveLength(1);
  });

  it("does not offer an already selected vehicle again", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: [cases[0]] } }) }));
    const user = userEvent.setup();
    render(<CaseMultiSelector name="shipmentCaseIds" label="Vehicles" />);

    await user.type(screen.getByRole("searchbox"), "001234");
    await user.click(await screen.findByRole("option", { name: /001234.*Honda.*Accord/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "001234" } });
    await waitFor(() => expect(screen.queryByRole("option", { name: /Honda.*Accord/ })).not.toBeInTheDocument());
    expect(document.querySelectorAll('input[name="shipmentCaseIds"]')).toHaveLength(1);
  });
});
