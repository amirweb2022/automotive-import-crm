import { describe, expect, it } from "vitest";
import { vehicleInputSchema, vehicleSearchSchema, vehicleUpdateSchema } from "./validation";

describe("vehicle validation", () => {
  it("normalizes VIN to uppercase and accepts valid vehicle data", () => {
    const parsed = vehicleInputSchema.parse({ chassisSuffix: "۰۰۴۳۵۲", manufacturer: "Honda", model: "Accord", modelYear: 2020 });
    expect(parsed.chassisSuffix).toBe("004352");
    expect(parsed.modelYear).toBe(2020);
  });

  it("rejects malformed VIN values", () => {
    expect(vehicleInputSchema.safeParse({ chassisSuffix: "12A456", manufacturer: "Honda", model: "Accord", modelYear: 2020 }).success).toBe(false);
    expect(vehicleInputSchema.safeParse({ chassisSuffix: "12345", manufacturer: "Honda", model: "Accord", modelYear: 2020 }).success).toBe(false);
  });

  it("accepts the six-digit suffix by itself and normalizes empty optional fields", () => {
    expect(vehicleInputSchema.parse({ chassisSuffix: "٠٠٤٣٥٢", manufacturer: "", model: "", modelYear: "" })).toEqual({
      chassisSuffix: "004352",
      manufacturer: null,
      model: null,
      modelYear: null,
      exteriorColor: null,
      notes: null,
    });
  });

  it("allows clearing optional attributes during vehicle edits", () => {
    expect(vehicleUpdateSchema.parse({ manufacturer: null, model: null, modelYear: null, exteriorColor: null, notes: null })).toEqual({
      manufacturer: null, model: null, modelYear: null, exteriorColor: null, notes: null,
    });
  });

  it("keeps omitted edit fields unchanged and normalizes blank optional text", () => {
    expect(vehicleUpdateSchema.parse({})).toEqual({});
    expect(vehicleUpdateSchema.parse({ manufacturer: "  ", notes: "  " })).toEqual({ manufacturer: null, notes: null });
    expect(vehicleUpdateSchema.parse({ manufacturer: null, modelYear: null })).toMatchObject({ manufacturer: null, modelYear: null });
  });

  it("parses default paging and search terms", () => {
    expect(vehicleSearchSchema.parse({ q: "honda" })).toEqual({ q: "honda", page: 1, pageSize: 10 });
    expect(vehicleSearchSchema.parse({ q: "\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6" }).q).toBe("123456");
  });
});
