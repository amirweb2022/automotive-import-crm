import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VehicleMultiSelector } from "./vehicle-multi-selector";

const vehicles = [
  { id: "vehicle-1", vin: "001234", manufacturer: "Honda", model: "Accord", modelYear: 2022 },
  { id: "vehicle-2", vin: "005678", manufacturer: "Toyota", model: "Camry", modelYear: 2023 },
];

describe("vehicle multi selector", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("allows multiple vehicle selections and removal while posting each ID as vehicleIds", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { items: vehicles } }) }));
    const user = userEvent.setup();
    const { container } = render(<VehicleMultiSelector name="vehicleIds" label="خودروها" />);
    await user.type(screen.getByRole("combobox"), "00");
    await user.click(await screen.findByRole("option", { name: /001234.*Honda/ }));
    await user.click(await screen.findByRole("option", { name: /005678.*Toyota/ }));
    expect([...container.querySelectorAll<HTMLInputElement>('input[name="vehicleIds"]')].map(input => input.value)).toEqual(["vehicle-1", "vehicle-2"]);
    await user.click(screen.getByRole("button", { name: "حذف خودروی 001234" }));
    expect([...container.querySelectorAll<HTMLInputElement>('input[name="vehicleIds"]')].map(input => input.value)).toEqual(["vehicle-2"]);
  });
});
