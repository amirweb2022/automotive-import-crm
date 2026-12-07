import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
const success = vi.fn();
const error = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/ui/toast-provider", () => ({ useToast: () => ({ success, error }) }));

import { ShipmentStatusControl } from "./shipment-status-control";

describe("manual shipment status control", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  function openMenu() {
    const details = screen.getByText("وضعیت پرونده").parentElement?.querySelector("details");
    if (!details) throw new Error("Status dropdown was not rendered");
    fireEvent.click(details.querySelector("summary")!);
    return details;
  }

  it("shows the Persian status catalog and enables any status except the current one", () => {
    render(<ShipmentStatusControl shipmentCaseId="case-1" status="LOADED_ON_VESSEL" lifecycle="OPEN" />);
    const details = openMenu();
    const option = (label: string) => [...details.querySelectorAll("button")].find(button => button.textContent?.includes(label))!;

    expect(details.querySelector("summary")?.textContent).toContain("بارگیری روی شناور");
    expect(details.querySelectorAll("button")).toHaveLength(10);
    expect(details.textContent).toContain("در صف تخلیه از کشتی");
    expect(details.textContent).toContain("آماده بارگیری از بندر لنگه");
    expect(details.textContent).not.toContain("در انتظار حمل زمینی");
    expect(option("دریافت‌شده در دبی")).toBeEnabled();
    expect(option("بارگیری روی شناور")).toBeDisabled();
    expect(option("در مسیر دریایی")).toBeEnabled();
    expect(option("تخلیه‌شده در بندر لنگه")).toBeEnabled();
    expect(option("در حال ترخیص")).toBeEnabled();
  });

  it("submits the next milestone with loading feedback and refreshes the page", async () => {
    let resolveResponse: (response: { ok: boolean; json: () => Promise<{ data: object }> }) => void = () => undefined;
    const fetchMock = vi.fn().mockReturnValue(new Promise(resolve => { resolveResponse = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    render(<ShipmentStatusControl shipmentCaseId="case-1" status="LOADED_ON_VESSEL" lifecycle="OPEN" />);
    const details = openMenu();
    const next = [...details.querySelectorAll("button")].find(button => button.textContent?.includes("در مسیر دریایی"))!;
    fireEvent.click(next);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/shipment-cases/case-1/status", expect.objectContaining({ method: "POST" })));
    expect(screen.getByRole("status")).toHaveTextContent("در حال ثبت تغییر وضعیت");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: "AT_SEA", reason: "تغییر وضعیت دستی" });
    resolveResponse({ ok: true, json: async () => ({ data: {} }) });
    await waitFor(() => expect(success).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });

  it("shows Persian server errors without refreshing the page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: { message: "تغییر وضعیت مجاز نیست." } }) }));
    render(<ShipmentStatusControl shipmentCaseId="case-1" status="LOADED_ON_VESSEL" lifecycle="OPEN" />);
    const details = openMenu();
    fireEvent.click([...details.querySelectorAll("button")].find(button => button.textContent?.includes("در مسیر دریایی"))!);

    expect(await screen.findByRole("alert")).toHaveTextContent("تغییر وضعیت مجاز نیست.");
    expect(error).toHaveBeenCalledWith("تغییر وضعیت مجاز نیست.");
    expect(refresh).not.toHaveBeenCalled();
  });
});
