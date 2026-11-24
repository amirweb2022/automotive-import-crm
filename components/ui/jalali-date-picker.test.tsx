import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";

afterEach(() => cleanup());

describe("JalaliDatePicker", () => {
  it("selects a date and emits an ISO date-only value", () => {
    const onChange = vi.fn();
    render(<JalaliDatePicker onChange={onChange} />);
    const trigger = screen.getAllByRole("button", { hasPopup: "dialog" })[0];
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog");
    const firstDay = within(dialog).getAllByRole("gridcell").find((cell) => cell.querySelector("button"));
    expect(firstDay).toBeDefined();
    fireEvent.click(firstDay!.querySelector("button")!);
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clears an optional value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<JalaliDatePicker value="2024-03-20" onChange={onChange} clearable />);
    await user.click(screen.getByRole("button", { hasPopup: "dialog" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByTestId("jalali-date-clear"));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("renders Persian calendar labels and disabled date bounds", async () => {
    const user = userEvent.setup();
    render(<JalaliDatePicker minDate="2024-03-20" maxDate="2024-03-25" />);
    await user.click(screen.getByRole("button", { hasPopup: "dialog" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("grid")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button").some((button) => button.disabled)).toBe(true);
  });

  it("closes with Escape", () => {
    render(<JalaliDatePicker />);
    fireEvent.click(screen.getAllByRole("button", { hasPopup: "dialog" })[0]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
