import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MoneyInput } from "@/components/ui/money-input";
import { normalizeMoneyInput, moneyInputCaret } from "@/lib/money-input";

describe("MoneyInput", () => {
  afterEach(() => cleanup());
  it("formats edit values and lets forms submit the canonical decimal", () => {
    render(<form aria-label="cost"><MoneyInput aria-label="amount" name="amount" defaultValue="25000000.1250" /></form>);
    const input = screen.getByRole("textbox", { name: "amount" }) as HTMLInputElement;
    expect(input.value).toBe("25,000,000.1250");
    expect(normalizeMoneyInput(new FormData(input.form!).get("amount") as string)).toBe("25000000.1250");
  });

  it("formats pasted grouped text and Persian digits while preserving entered style", () => {
    render(<MoneyInput aria-label="amount" name="amount" />);
    const input = screen.getByRole("textbox", { name: "amount" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "25000000.5" } });
    expect(input.value).toBe("25,000,000.5");
    fireEvent.change(input, { target: { value: "۲۵۰۰۰۰۰۰.۵۰" } });
    expect(input.value).toBe("۲۵,۰۰۰,۰۰۰.۵۰");
    expect(normalizeMoneyInput(input.value)).toBe("25000000.50");
  });

  it("maps the logical caret across inserted group separators", () => {
    expect(moneyInputCaret("12,345", 3)).toBe(4);
    expect(moneyInputCaret("12,345", 5)).toBe(6);
  });
});
