import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { VehicleImport } from "./vehicle-import";

describe("vehicle import confirmation UI", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("previews all worksheet columns as read-only and confirms persisted results", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { batchId: "b1", totalRows: 1, validRows: 1, invalidRows: 0, rows: [{ id: "r1", excelRowNumber: 2, classification: "VALID", importData: { sourceValues: [1, "سورنتو", "VIN000415776", null, "مشتری", 2026, "سفید", "1405/09/05", "200/500", "انزلی", null] } }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { imported: 1, skipped: 0, failed: 0, rejected: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { rows: [] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<VehicleImport />);
    expect(screen.getByLabelText(/واحد پول هزینه‌ها/)).toBeRequired();
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/فایل XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/فایل XLSX/).closest("form")!);
    await screen.findByText("VIN000415776");
    expect(screen.getAllByRole("columnheader")).toHaveLength(11);
    expect(screen.queryByRole("textbox", { name: /هزینه/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تأیید و ثبت اطلاعات" }));
    await waitFor(() => expect(screen.getByText(/واردشده: ۱/)).toBeInTheDocument());
    expect(refresh).toHaveBeenCalled();
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({ batchId: "b1" });
  });

  it("shows the server error and keeps the preview available after a failed confirmation", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { batchId: "b2", totalRows: 1, validRows: 1, invalidRows: 0, rows: [{ id: "r2", excelRowNumber: 2, classification: "VALID", importData: { sourceValues: [1, "خودرو", "000001"] } }] } }) })
      .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ error: { message: "ثبت اطلاعات با خطا روبه‌رو شد." } }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/فایل XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/فایل XLSX/).closest("form")!);
    fireEvent.click(await screen.findByRole("button", { name: "تأیید و ثبت اطلاعات" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ثبت اطلاعات با خطا روبه‌رو شد.");
    expect(screen.getByText("خودرو")).toBeInTheDocument();
  });

  it("keeps confirmation locked and polls until the server reports completed", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { batchId: "b3", totalRows: 1, validRows: 1, invalidRows: 0, rows: [{ id: "r3", excelRowNumber: 2, classification: "VALID", importData: { sourceValues: [1] } }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { processing: true, imported: 0, skipped: 0, failed: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { status: "COMPLETED", imported: 1, skipped: 0, failed: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { rows: [] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    render(<VehicleImport />);
    const file = new File(["xlsx"], "cars.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/فایل XLSX/), { target: { files: [file] } });
    fireEvent.submit(screen.getByLabelText(/فایل XLSX/).closest("form")!);
    const button = await screen.findByRole("button", { name: "تأیید و ثبت اطلاعات" });
    fireEvent.click(button);
    expect(await screen.findByRole("status")).toHaveTextContent("در حال ثبت اطلاعات");
    expect(button).toBeDisabled();
    await waitFor(() => expect(screen.getByText(/واردشده: ۱/)).toBeInTheDocument(), { timeout: 5000 });
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/vehicles/import/confirm")).toHaveLength(1);
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/vehicles/import/status/b3")).toBe(true);
  });
});
