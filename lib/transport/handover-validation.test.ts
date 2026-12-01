import { describe, expect, it } from "vitest";
import { handoverSchema } from "./validation";

describe("handover with explicit optional closure", () => {
  it("leaves cases open unless closeCase is explicitly selected", () => {
    expect(handoverSchema.parse({ recipientName: "Recipient", handedOverAt: "2026-12-01" }).closeCase).toBe(false);
    expect(handoverSchema.parse({ recipientName: "Recipient", handedOverAt: "2026-12-01", closeCase: true, closureReason: "Documents delivered" })).toMatchObject({ closeCase: true, closureReason: "Documents delivered" });
    expect(handoverSchema.safeParse({ recipientName: "", handedOverAt: "2026-12-01", closeCase: true }).success).toBe(false);
  });
});
