import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VehicleList } from "./vehicle-list";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

describe("vehicle list actions", () => {
  it("links each vehicle to its own details page and formats its year without grouping", async () => {
    const result = {
      items: [{ id: "vehicle-1", vin: "004352", manufacturer: "Honda", model: "Civic", modelYear: 2026, exteriorColor: null, notes: null }],
      total: 1, page: 1, pageSize: 10, totalPages: 1,
    } as never;
    render(<VehicleList result={result} query="" />);
    const details = screen.getByRole("link", { name: "مشاهده جزئیات" });
    expect(details).toHaveAttribute("href", "/vehicles/vehicle-1");
    expect(screen.getByText("2026")).toBeInTheDocument();
    await waitFor(() => expect(details).toBeInTheDocument());
    cleanup();
  });
});
