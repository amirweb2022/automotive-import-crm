import { describe, expect, it } from "vitest";
import { customerTrackingUrl } from "./tracking-link-url";

describe("existing customer tracking URL format", () => {
  it.each(["http://localhost:3000", "https://crm.example.com"])("uses the current %s origin and existing token", origin => {
    expect(customerTrackingUrl("wdiVoEc7DVoSGsUTMns51R9m0dRIywCkYmOUuin1PE0", origin))
      .toBe(`${origin}/track/wdiVoEc7DVoSGsUTMns51R9m0dRIywCkYmOUuin1PE0`);
  });

  it("supports the relative path used during server rendering", () => {
    expect(customerTrackingUrl("permanent-token")).toBe("/track/permanent-token");
  });
});
