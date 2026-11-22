import { describe, expect, it } from "vitest";
import { smsTemplateBodySchema, templateInputSchema, validateTemplateBody } from "./validation";
describe("SMS template validation", () => {
  it("accepts supported placeholders", () => expect(validateTemplateBody("سلام {{customerName}} {{vehicleIdentifier}} {{shipmentStatus}} {{eventDate}}")).toContain("{{customerName}}"));
  it("rejects unknown placeholders", () => expect(() => validateTemplateBody("{{secret}}" )).toThrow("Unknown template variables"));
  it("validates bodies independently of authorization; activation is controlled by the ADMIN endpoint", () => expect(templateInputSchema.safeParse({ eventType: "AT_SEA", name: "x", body: "سلام", isActive: false }).success).toBe(true));
  it("allows validation of an approved test body without supplying product copy", () => expect(smsTemplateBodySchema.safeParse("Test: {{customerName}} / {{vehicleIdentifier}} / {{shipmentStatus}} / {{eventDate}}").success).toBe(true));
});
