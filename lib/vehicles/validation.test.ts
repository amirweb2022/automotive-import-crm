import { describe, expect, it } from "vitest";
import { vehicleInputSchema, vehicleSearchSchema } from "./validation";

describe("vehicle validation", () => {
  it("normalizes VIN to uppercase and accepts valid vehicle data", () => {
    const parsed = vehicleInputSchema.parse({ vin: "1hgcm82633a004352", manufacturer: "Honda", model: "Accord", modelYear: 2020 });
    expect(parsed.vin).toBe("1HGCM82633A004352");
    expect(parsed.modelYear).toBe(2020);
  });

  it("rejects malformed VIN values", () => {
    expect(vehicleInputSchema.safeParse({ vin: "INVALID", manufacturer: "Honda", model: "Accord", modelYear: 2020 }).success).toBe(false);
  });

  it("parses default paging and search terms", () => {
    expect(vehicleSearchSchema.parse({ q: "honda" })).toEqual({ q: "honda", page: 1, pageSize: 10 });
  });
});
