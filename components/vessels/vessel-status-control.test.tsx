import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { VesselStatusControl } from "./vessel-status-control";

describe("vessel status control", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("disables the action and shows loading feedback until the multi-vehicle request completes", async () => {
    let resolveResponse: (response: Response) => void = () => undefined;
    const fetchMock = vi.fn().mockReturnValue(new Promise<Response>(resolve => { resolveResponse = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    render(<VesselStatusControl id="vessel-1" status="PREPARING" />);
    const button = screen.getByRole("button", { name: "تأیید بارگیری" });
    fireEvent.click(button);

    await waitFor(() => expect(button).toBeDisabled());
    expect(screen.getByRole("button", { name: /در حال ثبت/ })).toHaveAttribute("aria-busy", "true");
    expect(fetchMock).toHaveBeenCalledWith("/api/vessel-shipments/vessel-1/status", expect.objectContaining({ method: "PATCH" }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: "LOADED_ON_VESSEL" });

    resolveResponse(new Response(JSON.stringify({ data: { changed: 56, changedCaseIds: [], skipped: [] } }), { status: 200 }));
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByRole("status")).toHaveTextContent("تغییر یافت: 56");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("shows a Persian error when the server returns an empty body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    render(<VesselStatusControl id="vessel-1" status="PREPARING" />);
    fireEvent.click(screen.getByRole("button", { name: "تأیید بارگیری" }));
    expect(await screen.findByRole("status")).toHaveTextContent("ثبت وضعیت انجام نشد");
    expect(refresh).not.toHaveBeenCalled();
  });
});
