import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";

afterEach(() => cleanup());

describe("JalaliDatePicker", () => {
  it("selects a date and emits an ISO date-only value", async () => {
    const onChange = vi.fn();
    render(<JalaliDatePicker onChange={onChange} />);
    const trigger = screen.getAllByRole("button", { hasPopup: "dialog" })[0];
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("grid");
    const firstDay = within(dialog).getAllByRole("gridcell")[0];
    expect(firstDay).toBeDefined();
    fireEvent.click(firstDay!);
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not allow free-text entry or expose time selection controls", async () => {
    const user = userEvent.setup();
    render(<JalaliDatePicker defaultValue="2026-03-20" />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("readonly");
    await user.click(screen.getByRole("button", { hasPopup: "dialog" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/hour|minute|second|AM|PM/i)).not.toBeInTheDocument();
  });

  it("clears an optional value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<JalaliDatePicker value="2024-03-20" onChange={onChange} clearable />);
    await user.click(screen.getByRole("button", { hasPopup: "dialog" }));
    await screen.findByTestId("jalali-date-clear");
    await user.click(screen.getByTestId("jalali-date-clear"));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("renders Persian calendar labels and disabled date bounds", async () => {
    const user = userEvent.setup();
    render(<JalaliDatePicker minDate="2024-03-20" maxDate="2024-03-25" />);
    await user.click(screen.getByRole("button", { hasPopup: "dialog" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("grid")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("gridcell").some((cell) => cell.getAttribute("aria-disabled") === "true" || cell.parentElement?.classList.contains("rmdp-disabled"))).toBe(true);
    expect(within(dialog).getAllByText(/فروردین|اردیبهشت|اسفند/).length).toBeGreaterThan(0);
  });

  it("supports arrow-key navigation and Enter selection", async () => {
    const onChange = vi.fn();
    render(<JalaliDatePicker onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { hasPopup: "dialog" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("grid");
    const cells = within(dialog).getAllByRole("gridcell");
    cells[0]!.focus();
    fireEvent.keyDown(cells[0]!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cells[1]);
    fireEvent.keyDown(cells[1]!, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
  });

  it("closes with Escape", () => {
    render(<JalaliDatePicker />);
    fireEvent.click(screen.getAllByRole("button", { hasPopup: "dialog" })[0]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
