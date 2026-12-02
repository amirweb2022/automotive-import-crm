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
      { id: "case-1", identifier: "SHP-000001", vehicle: { identifier: "VEH-000001", vin: "001234", manufacturer: "Honda", model: "Accord" } },
      { id: "case-2", identifier: "SHP-000002", vehicle: { identifier: "VEH-000002", vin: "005678", manufacturer: "Toyota", model: "Camry" } },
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

describe("shipment case creation form", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("submits exactly one selected vehicle ID", async () => {
    const vehicles = [
      { id: "vehicle-1", identifier: "VEH-000001", vin: "001234", manufacturer: "Honda", model: "Accord", modelYear: 2022 },
      { id: "vehicle-2", identifier: "VEH-000002", vin: "005678", manufacturer: "Toyota", model: "Camry", modelYear: 2023 },
    ];
    const fetchMock = vi.fn().mockImplementation((_url: string, options?: RequestInit) => Promise.resolve({
      ok: true,
      json: async () => options?.method === "POST" ? { data: { id: "case-1" } } : { data: { items: vehicles } },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    const config: FormConfig = { title: "Case", endpoint: "/api/shipment-cases", fields: [["vehicleId", "خودرو", "vehicle-selector"]] };
    render(<CreateFormClient kind="cases" config={config} />);
    await user.type(screen.getByRole("combobox"), "00");
    await user.click(await screen.findByRole("option", { name: /001234.*Honda/ }));
    fireEvent.submit(screen.getByRole("button", { name: "ثبت اطلاعات" }).closest("form")!);
    await waitFor(() => expect(fetchMock.mock.calls.some(([, options]) => options?.method === "POST")).toBe(true));
    const createRequest = fetchMock.mock.calls.find(([, options]) => options?.method === "POST")!;
    expect(createRequest[0]).toBe("/api/shipment-cases");
    expect(JSON.parse(createRequest[1].body)).toMatchObject({ vehicleId: "vehicle-1" });
  });
});

describe("optional voyage manifest preselection", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("submits the case supplied by the contextual voyage action", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { id: "voyage-1" } }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<CreateFormClient kind="voyages" config={{ title: "Voyage", endpoint: "/api/voyages", fields: [["shipmentCaseIds", "پرونده‌های واجد شرایط", "case-multi-selector-optional"]] }} initialCaseSelection={[{ id: "case-1", identifier: "SHP-000001", status: "RECEIVED_IN_DUBAI", lifecycle: "OPEN", vehicle: { identifier: "VEH-000001", vin: "004352", manufacturer: "Honda", model: "Civic" } }]} />);

    fireEvent.submit(screen.getByRole("button", { name: /ثبت اطلاعات/ }).closest("form")!);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/voyages", expect.objectContaining({ method: "POST" })));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ shipmentCaseIds: ["case-1"] });
  });
});
