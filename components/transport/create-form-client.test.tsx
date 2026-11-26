import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateFormClient } from "./create-form-client";
import type { FormConfig } from "./form-config";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

describe("carrier trip creation form", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("submits all selected ShipmentCase IDs in the trip API contract", async () => {
    const selectableCases = [
      { id: "case-1", vehicleId: "vehicle-1", vehicle: { vin: "001234", manufacturer: "Honda", model: "Accord" } },
      { id: "case-2", vehicleId: "vehicle-2", vehicle: { vin: "005678", manufacturer: "Toyota", model: "Camry" } },
    ];
    const fetchMock = vi.fn().mockImplementation((_url: string, options?: RequestInit) => Promise.resolve({
      ok: true,
      json: async () => options?.method === "POST" ? { data: { id: "trip-1" } } : { data: { items: selectableCases } },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    const config: FormConfig = { title: "Trip", endpoint: "/api/carrier-trips", fields: [["destination", "مقصد", "select"], ["shipmentCaseIds", "خودروهای آماده حمل", "case-multi-selector"]] };
    render(<CreateFormClient kind="trips" config={config} />);

    await user.type(screen.getByRole("searchbox"), "00");
    await user.click(await screen.findByRole("option", { name: /001234.*Honda/ }));
    await user.type(screen.getByRole("searchbox"), "00");
    await user.click(await screen.findByRole("option", { name: /005678.*Toyota/ }));
    fireEvent.change(screen.getByLabelText("مقصد"), { target: { value: "Jolfa" } });
    fireEvent.submit(screen.getByRole("button", { name: "ثبت اطلاعات" }).closest("form")!);

    await waitFor(() => expect(fetchMock.mock.calls.some(([, options]) => options?.method === "POST")).toBe(true));
    const createRequest = fetchMock.mock.calls.find(([, options]) => options?.method === "POST")!;
    expect(createRequest[0]).toBe("/api/carrier-trips");
    expect(JSON.parse(createRequest[1].body)).toMatchObject({ shipmentCaseIds: ["case-1", "case-2"], destination: "Jolfa" });
  });
});
