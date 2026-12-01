import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { paymentInput, costInput } from "./validation";

describe("cost input precision", () => {
  const cost = { categoryId: "cat", description: "Port", amount: "12.3401", currency: "USD", incurredAt: "2026-11-22" };
  it("accepts exact positive decimal values and rejects zero, negative and excess precision", () => {
    expect(costInput.safeParse(cost).success).toBe(true);
    for (const amount of ["0", "0.0000", "-1", "1.00001", "1.2x"]) expect(costInput.safeParse({ ...cost, amount }).success).toBe(false);
  });
  it("adds partial payments and preserves exact decimal balances", () => {
    const total = new Prisma.Decimal("100.1001");
    const first = new Prisma.Decimal("33.3333");
    const second = new Prisma.Decimal("66.7668");
    expect(first.plus(second).equals(total)).toBe(true);
    expect(total.minus(first).toFixed(4)).toBe("66.7668");
  });
  it("validates payment operation keys and amount", () => {
    const payment = { amount: "1.2500", paidAt: "2026-11-22", idempotencyKey: "payment-operation-123" };
    expect(paymentInput.safeParse(payment).success).toBe(true);
    expect(paymentInput.safeParse({ ...payment, amount: "-2" }).success).toBe(false);
    expect(paymentInput.safeParse({ ...payment, paidAt: "2026-11-22T10:00:00Z" }).success).toBe(false);
    expect(paymentInput.safeParse({ amount: "1", paidAt: new Date() }).success).toBe(false);
  });
  it("accepts an optional initial payment and rejects a malformed one", () => {
    expect(costInput.safeParse({ ...cost, creationIdempotencyKey: "cost-create-operation-1", initialPayment: { amount: "5", paidAt: "2026-11-22", idempotencyKey: "payment-operation-123" } }).success).toBe(true);
    expect(costInput.safeParse({ ...cost, initialPayment: { amount: "0", paidAt: "2026-11-22", idempotencyKey: "payment-operation-123" } }).success).toBe(false);
  });
});
