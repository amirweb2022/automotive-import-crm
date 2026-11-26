import { describe, expect, it } from "vitest";
import { costInput, paymentInput } from "./validation";

describe("optional cost form fields", () => {
  it("normalizes blank optional notes and payment references to null", () => {
    expect(costInput.parse({ categoryId: "c1", description: "Fee", amount: "1", currency: "USD", incurredAt: "2026-11-26", notes: "  " }).notes).toBeNull();
    expect(paymentInput.parse({ amount: "1", paidAt: "2026-11-26", idempotencyKey: "key-12345", reference: "" }).reference).toBeNull();
  });
});
