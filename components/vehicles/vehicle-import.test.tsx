import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VehicleImport } from "./vehicle-import";

describe("vehicle import confirmation UI", () => {
  beforeEach(() => { cleanup(); vi.restoreAllMocks(); vi.stubGlobal("confirm", vi.fn(() => true)); });
  it("refreshes row outcomes and import history after confirmation", async () => {
    const responses = [
      { data: { batchId: "b1", totalRows: 1, validRows: 1, invalidRows: 0, rows: [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { manufacturer: "Honda", model: "Accord", modelYear: 2020 }, classification: "VALID", errors: {} }] } },
      { data: { imported: 1, rejected: 0 } },
      { data: { rows: [{ excelRowNumber: 2, chassisSuffix: "004352", vehicleData: { manufacturer: "Honda", model: "Accord", modelYear: 2020 }, classification: "VALID", outcome: "IMPORTED", errors: null }] } },
      { data: [{ id: "b1", filename: "cars.xlsx", createdAt: "2026-11-23T10:00:00.000Z", importedRows: 1, rejectedRows: 0 }] },
    ];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => ({ ok: true, json: async () => responses.shift() })));
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/XLSX/).closest("form")!);
    await waitFor(() => expect(screen.getByRole("button", { name: /تأیید ورود/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /تأیید ورود/ }));
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/cars.xlsx/)).toBeInTheDocument());
  });

  it("requires a shared explicit customer choice for name-only rows", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { batchId: "b2", totalRows: 1, validRows: 1, invalidRows: 0, rows: [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { model: "Accord" }, importData: { customerName: "مشتری مشترک", phone: null, customerCandidates: [{ id: "customer-1", identifier: "CUS-000001", displayName: "مشتری مشترک", phone: "+989121234567" }] }, classification: "VALID", errors: {} }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { imported: 1, rejected: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { rows: [{ excelRowNumber: 2, chassisSuffix: "004352", vehicleData: { model: "Accord" }, classification: "VALID", outcome: "IMPORTED", errors: null }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/XLSX/).closest("form")!);
    const choice = await screen.findByLabelText("مشتری مشترک");
    expect(screen.getByRole("button", { name: /ابتدا مشتری‌های بدون شماره تماس/ })).toBeDisabled();
    fireEvent.change(choice, { target: { value: "customer-1" } });
    fireEvent.click(screen.getByRole("button", { name: /تأیید ورود/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ customerResolutions: { "مشتری مشترک": "customer-1" } });
  });

  it("lets staff correct an ambiguous cost in preview and sends it for confirmation", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { batchId: "b3", totalRows: 1, validRows: 0, invalidRows: 1, rows: [{ excelRowNumber: 2, chassisSuffix: "004352", vehicle: { model: "Accord" }, importData: { customerName: "مشتری", phone: "09120000000", recoveryCost: "200/500", shippingCost: null }, classification: "INVALID", errors: { recoveryCost: ["مبلغ هزینه مبهم"] } }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { imported: 1, rejected: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { rows: [] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/XLSX/).closest("form")!);
    const amount = await screen.findByLabelText("هزینه ریکاوری ردیف 2");
    fireEvent.change(amount, { target: { value: "۲۰۰٫۵" } });
    fireEvent.click(screen.getByRole("button", { name: /تأیید ورود/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ costEdits: { "2": { recoveryCost: "۲۰۰٫۵", shippingCost: "" } } });
  });
});
