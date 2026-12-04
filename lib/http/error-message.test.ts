import { describe, expect, it } from "vitest";
import { persianErrorMessage } from "./error-message";

describe("Persian API error messages", () => {
  it("preserves an existing Persian business message", () => {
    expect(persianErrorMessage({ code: "CONFLICT", status: 409, message: "پرونده بسته است." })).toBe("پرونده بسته است.");
  });

  it("never exposes English or technical exception text", () => {
    expect(persianErrorMessage({ code: "INTERNAL_ERROR", status: 500, message: "PostgreSQL 23505 at /server/path" })).toBe("در پردازش درخواست خطایی رخ داد. دوباره تلاش کنید.");
  });

  it("maps authentication, permission, validation, and network failures to Persian", () => {
    expect(persianErrorMessage({ code: "UNAUTHORIZED", status: 401 })).toContain("وارد");
    expect(persianErrorMessage({ code: "FORBIDDEN", status: 403 })).toContain("دسترسی");
    expect(persianErrorMessage({ code: "VALIDATION_ERROR", status: 400 })).toContain("اطلاعات");
    expect(persianErrorMessage({ code: "NETWORK_ERROR", status: 0 })).toContain("اتصال");
  });
});
