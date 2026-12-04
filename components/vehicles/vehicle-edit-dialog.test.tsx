import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VehicleEditDialog } from "@/components/vehicles/vehicle-edit-dialog";
import { ToastProvider } from "@/components/ui/toast-provider";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

describe("VehicleEditDialog submission", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); refresh.mockClear(); });
  afterEach(() => cleanup());

  it("closes, refreshes, and announces success after server confirmation", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, text: async () => JSON.stringify({ data: {} }) } as Response);
    const user = userEvent.setup();
    render(<ToastProvider><VehicleEditDialog vehicle={{ id: "v1", manufacturer: "Honda", model: "Civic", modelYear: 2020, exteriorColor: null, notes: null }} /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "ویرایش" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "ذخیره تغییرات" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("مشخصات خودرو با موفقیت ویرایش شد.");
  });

  it("keeps the dialog and entered values after a server error", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, text: async () => '{"error":{"message":"Server validation failed."}}' } as Response);
    const user = userEvent.setup();
    render(<ToastProvider><VehicleEditDialog vehicle={{ id: "v1", manufacturer: "Honda", model: "Civic", modelYear: 2020, exteriorColor: null, notes: null }} /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "ویرایش" }));
    const dialog = await screen.findByRole("dialog");
    const manufacturer = within(dialog).getByLabelText("سازنده") as HTMLInputElement;
    await user.clear(manufacturer);
    await user.type(manufacturer, "Toyota");
    fireEvent.click(within(dialog).getByRole("button", { name: "ذخیره تغییرات" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Server validation failed.");
    expect(manufacturer.value).toBe("Toyota");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });
});
