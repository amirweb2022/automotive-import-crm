import { describe, expect, it } from "vitest";
import { formatMoneyInput, normalizeMoneyInput } from "@/lib/money-input";

describe("money input formatting", () => {
  it("groups the integer part and keeps decimal precision", () => {
    expect(formatMoneyInput("1000")).toBe("1,000");
    expect(formatMoneyInput("150000.2500")).toBe("150,000.2500");
  });

  it("formats Persian digits without changing their digit style", () => {
    expect(formatMoneyInput("۱۵۰۰۰۰٫۲۵")).toBe("۱۵۰,۰۰۰٫۲۵");
    expect(normalizeMoneyInput("۱۵۰,۰۰۰٫۲۵")).toBe("150000.25");
  });

  it("preserves Arabic-Indic digit style when it is entered", () => {
    expect(formatMoneyInput("١٥٠٠٠٠٫٢٥")).toBe("١٥٠,٠٠٠٫٢٥");
    expect(normalizeMoneyInput("١٥٠,٠٠٠٫٢٥")).toBe("150000.25");
  });

  it("accepts formatted and unformatted pasted values", () => {
    expect(normalizeMoneyInput("25,000,000.1250")).toBe("25000000.1250");
    expect(normalizeMoneyInput("۲۵۰۰۰۰۰۰.۱۲۵۰")).toBe("25000000.1250");
  });

  it("uses the locale decimal separator for Persian decimal input", () => {
    expect(normalizeMoneyInput("۱٬۲۳۴٫۵۰")).toBe("1234.50");
  });
});
