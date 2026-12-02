import { describe, expect, it } from "vitest";
import { eventQuerySchema, smsTemplateBodySchema, templateInputSchema, validateTemplateBody } from "./validation";
describe("SMS template validation", () => {
  it("accepts supported placeholders", () => expect(validateTemplateBody("سلام {{customerName}} {{vehicleIdentifier}} {{shipmentStatus}} {{eventDate}}")).toContain("{{customerName}}"));
  it("rejects unknown placeholders", () => expect(() => validateTemplateBody("{{secret}}" )).toThrow("Unknown template variables"));
  it("rejects literal internal shipment status values in customer templates", () => expect(smsTemplateBodySchema.safeParse("خودرو در وضعیت AT_SEA است").success).toBe(false));
  it("validates bodies independently of authorization; activation is controlled by the ADMIN endpoint", () => expect(templateInputSchema.safeParse({ eventType: "AT_SEA", name: "x", body: "سلام", isActive: false }).success).toBe(true));
  it("allows validation of an approved test body without supplying product copy", () => expect(smsTemplateBodySchema.safeParse("Test: {{customerName}} / {{vehicleIdentifier}} / {{shipmentStatus}} / {{eventDate}}").success).toBe(true));
});

describe("SMS event search", () => {
  it("normalizes Persian chassis digits before matching vehicle identifiers", () => {
    expect(eventQuerySchema.parse({ q: "\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6" }).q).toBe("123456");
  });
});
