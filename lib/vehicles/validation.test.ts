import { describe, expect, it } from "vitest";
import { vehicleInputSchema, vehicleIntakeSchema, vehicleSearchSchema, vehicleUpdateSchema } from "./validation";

describe("vehicle validation", () => {
  it("preserves arbitrary chassis strings without normalization", () => {
    const parsed = vehicleInputSchema.parse({ chassisSuffix: "٠٠٤٣٥٢ ", manufacturer: "Honda", model: "Accord", modelYear: 2020 });
    expect(parsed.chassisSuffix).toBe("٠٠٤٣٥٢ ");
    expect(parsed.modelYear).toBe(2020);
  });

  it("accepts short, long, mixed, leading-zero, and empty chassis strings", () => {
    for (const chassisSuffix of ["12AB", "VIN-12345678901234567890", "7A9B12", "001234", ""]) {
      expect(vehicleInputSchema.parse({ chassisSuffix, manufacturer: "Honda", model: "Accord", modelYear: 2020 }).chassisSuffix).toBe(chassisSuffix);
    }
  });

  it("normalizes empty optional fields without changing chassis text", () => {
    expect(vehicleInputSchema.parse({ chassisSuffix: "Û Û Û¤Û£Û¥Û¢", manufacturer: "", model: "", modelYear: "" })).toEqual({
      chassisSuffix: "Û Û Û¤Û£Û¥Û¢",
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

  it("supports optional service-customer and shipment-case creation during intake", () => {
    const base = { chassisSuffix: "004352", manufacturer: "", model: "", modelYear: "" };
    const unlinked = vehicleIntakeSchema.parse(base);
    expect(unlinked.createShipmentCase).toBe(false);
    expect("customerId" in unlinked || "newCustomer" in unlinked).toBe(false);
    expect(vehicleIntakeSchema.safeParse({ ...base, customerId: "customer-1", newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "09121234567" } }).success).toBe(false);
    expect(vehicleIntakeSchema.parse({ ...base, newCustomer: { type: "INDIVIDUAL", displayName: "Buyer", phone: "09121234567" }, createShipmentCase: true, estimatedArrivalAt: "2026-12-10" }))
      .toMatchObject({ newCustomer: { phone: "+989121234567" }, createShipmentCase: true, estimatedArrivalAt: new Date("2026-12-10T00:00:00.000Z") });
  });

  it("parses default paging and search terms", () => {
    expect(vehicleSearchSchema.parse({ q: "honda" })).toEqual({ q: "honda", page: 1, pageSize: 10 });
    expect(vehicleSearchSchema.parse({ q: "١٢٣٤٥٦" }).q).toBe("123456");
  });
  it("accepts exact part filters with Persian and Arabic digits",()=>{
    expect(vehicleSearchSchema.parse({partNumber:"۳۴"}).partNumber).toBe("34");
    expect(vehicleSearchSchema.parse({partNumber:"٣٤"}).partNumber).toBe("34");
    expect(vehicleSearchSchema.safeParse({partNumber:"0"}).success).toBe(false);
  });
});
