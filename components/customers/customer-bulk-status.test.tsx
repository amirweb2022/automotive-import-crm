import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { CustomerBulkStatus } from "./customer-bulk-status";

const vehicles = [
  { id: "vehicle-1", identifier: "VEH-1", vin: "001234", manufacturer: "Toyota", model: "Corolla", caseIdentifier: "CASE-1", status: "AT_SEA", eligible: true, vesselName: "MV Test", partNumber: "2" },
  { id: "vehicle-2", identifier: "VEH-2", vin: "AB5678", manufacturer: "Kia", model: "Sportage", caseIdentifier: "CASE-2", status: "READY_FOR_LOADING_AT_LENGEH", eligible: true },
  { id: "vehicle-3", identifier: "VEH-3", vin: "", manufacturer: "Honda", model: "Civic", caseIdentifier: null, status: null, eligible: false },
];

describe("customer selective vehicle status", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
  beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", vi.fn()); });

  it("supports single and multiple card selection, deselection, select all and clear", () => {
    render(<CustomerBulkStatus customerId="customer-1" vehicles={vehicles} />);
    expect(screen.getByText(/نام کشتی: MV Test/)).toBeInTheDocument();
    expect(screen.getByText(/پارت ۲/)).toBeInTheDocument();
    const first = screen.getByRole("checkbox", { name: /VEH-1/ });
    fireEvent.click(first);
    expect(first).toBeChecked();
    expect(screen.getByText(/۱ خودروی انتخاب‌شده/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /VEH-2/ }));
    expect(screen.getByText(/۲ خودروی انتخاب‌شده/)).toBeInTheDocument();
    fireEvent.click(first);
    expect(first).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "انتخاب همه" }));
    expect(screen.getByText(/۲ خودروی انتخاب‌شده/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /VEH-3/ })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "لغو انتخاب" }));
    expect(screen.getByText(/۰ خودروی انتخاب‌شده/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ثبت وضعیت/ })).toBeDisabled();
  });

  it("submits only selected vehicles, then clears selection and refreshes", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ data: { updated: ["case-1"], unchanged: [], skipped: [] } }));
    render(<CustomerBulkStatus customerId="customer-1" vehicles={vehicles} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /VEH-2/ }));
    fireEvent.change(screen.getByLabelText("تغییر وضعیت خودروهای انتخاب‌شده"), { target: { value: "AT_SEA" } });
    fireEvent.click(screen.getByRole("button", { name: /ثبت وضعیت/ }));
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/customers/customer-1/status", expect.objectContaining({
      method: "POST", body: JSON.stringify({ vehicleIds: ["vehicle-2"], status: "AT_SEA" }),
    })));
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(screen.getByText(/۰ خودروی انتخاب‌شده/)).toBeInTheDocument();
  });

  it("shows a loading state and Persian server feedback while preventing duplicate clicks", async () => {
    let resolveResponse!: (response: Response) => void;
    vi.mocked(fetch).mockImplementationOnce(() => new Promise((resolve) => { resolveResponse = resolve; }));
    render(<CustomerBulkStatus customerId="customer-1" vehicles={vehicles} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /VEH-1/ }));
    fireEvent.click(screen.getByRole("button", { name: /ثبت وضعیت/ }));
    const loading = screen.getByRole("button", { name: "در حال ثبت…" });
    expect(loading).toBeDisabled();
    fireEvent.click(loading);
    resolveResponse(Response.json({ error: { message: "پرونده انتخاب‌شده دیگر واجد شرایط نیست." } }, { status: 409 }));
    expect(await screen.findByRole("status")).toHaveTextContent("پرونده انتخاب‌شده دیگر واجد شرایط نیست.");
    expect(screen.getByRole("checkbox", { name: /VEH-1/ })).toBeChecked();
  });

  it("uses Persian feedback for a network failure", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("Failed to fetch"));
    render(<CustomerBulkStatus customerId="customer-1" vehicles={vehicles} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /VEH-1/ }));
    fireEvent.click(screen.getByRole("button", { name: /ثبت وضعیت/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    expect(screen.getByRole("status")).not.toHaveTextContent("Failed to fetch");
  });
});
