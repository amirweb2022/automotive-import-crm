import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VehicleImport } from "./vehicle-import";

describe("vehicle import confirmation UI", () => {
  beforeEach(() => { vi.restoreAllMocks(); vi.stubGlobal("confirm", vi.fn(() => true)); });
  it("refreshes row outcomes and import history after confirmation", async () => {
    const responses = [
      { data: { batchId: "b1", totalRows: 1, validRows: 1, invalidRows: 0, duplicateRows: 0, rows: [{ excelRowNumber: 2, vin: "1HGCM82633A004352", vehicle: { manufacturer: "Honda", model: "Accord", modelYear: 2020 }, classification: "VALID", errors: {} }] } },
      { data: { imported: 1, rejected: 0 } },
      { data: { rows: [{ excelRowNumber: 2, vin: "1HGCM82633A004352", vehicleData: { manufacturer: "Honda", model: "Accord", modelYear: 2020 }, classification: "VALID", outcome: "IMPORTED", errors: null }] } },
      { data: [{ id: "b1", filename: "cars.xlsx", importedRows: 1, rejectedRows: 0 }] },
    ];
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => ({ ok: true, json: async () => responses.shift() })));
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText("فایل XLSX"), { target: { files: [file] } });
    fireEvent.submit(screen.getByRole("button", { name: "نمایش پیش‌نمایش" }).closest("form")!);
    await screen.findByRole("heading", { name: "پیش‌نمایش فایل" });
    fireEvent.click(screen.getByRole("button", { name: "تأیید ورود 1 خودرو" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("1 خودرو وارد شد"));
    expect(screen.getByText("ثبت شد")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ورود انجام شد" })).toBeDisabled();
    await waitFor(() => expect(screen.getByText(/cars.xlsx/)).toBeInTheDocument());
  });
});
