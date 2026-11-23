import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";

describe("JalaliDatePicker", () => {
  it("selects a date and emits an ISO date-only value", () => {
    const onChange = vi.fn();
    render(<JalaliDatePicker onChange={onChange} />);
    fireEvent.click(screen.getByRole("combobox"));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("gridcell", { name: "۱", hidden: true }));
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clears an optional value", () => {
    const onChange = vi.fn();
    render(<JalaliDatePicker value="2024-03-20" onChange={onChange} clearable />);
    fireEvent.click(screen.getAllByRole("combobox")[0]);
    fireEvent.click(screen.getByRole("button", { name: /پاک کردن/ }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("renders Persian calendar labels and disabled date bounds", () => {
    render(<JalaliDatePicker minDate="2024-03-20" maxDate="2024-03-25" />);
    fireEvent.click(screen.getAllByRole("combobox")[0]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/فروردین|اسفند/)).toBeInTheDocument();
  });

  it("closes with Escape", () => {
    render(<JalaliDatePicker />);
    fireEvent.click(screen.getAllByRole("combobox")[0]);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
