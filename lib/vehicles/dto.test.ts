import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { toFinancialAmountDTO, toVehicleListItemDTO } from "./dto";

describe("vehicle client DTO", () => {
  it("passes only vehicle edit/list fields and keeps financial decimals exact when explicitly serialized", () => {
    const dto = toVehicleListItemDTO({ id: "v1", vin: "123456", manufacturer: null, model: "Civic", modelYear: 2020, exteriorColor: null, notes: null });
    const amount = toFinancialAmountDTO({ amount: new Prisma.Decimal("1234567890123456.1234") });
    expect(dto).toEqual({ id: "v1", vin: "123456", manufacturer: null, model: "Civic", modelYear: 2020, exteriorColor: null, notes: null });
    expect(amount).toEqual({ amount: "1234567890123456.1234" });
    expect(JSON.parse(JSON.stringify({ dto, amount })).amount.amount).toBe("1234567890123456.1234");
  });
});
