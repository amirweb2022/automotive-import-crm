import { describe, expect, it } from "vitest";
import { customerInputSchema } from "./validation";

describe("optional customer form fields", () => {
  const base = { type: "INDIVIDUAL" as const, displayName: "مشتری", phone: "09123456789" };

  it("accepts omitted, null, and blank optional text and phone values", () => {
    expect(customerInputSchema.parse(base).alternatePhone).toBeUndefined();
    expect(customerInputSchema.parse({ ...base, alternatePhone: null, nationalId: null }).alternatePhone).toBeNull();
    expect(customerInputSchema.parse({ ...base, alternatePhone: "", nationalId: "   ", notes: "" })).toMatchObject({ alternatePhone: null, nationalId: null, notes: null });
  });

  it("continues to reject blank required customer fields", () => {
    expect(customerInputSchema.safeParse({ ...base, displayName: " " }).success).toBe(false);
    expect(customerInputSchema.safeParse({ ...base, phone: "" }).success).toBe(false);
  });
});
