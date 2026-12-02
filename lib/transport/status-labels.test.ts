import { describe, expect, it } from "vitest";
import { shipmentStatusLabel } from "./presentation";

describe("shipment status labels", () => {
  it("maps internal shipment statuses to Persian labels", () => {
    expect(shipmentStatusLabel("AT_SEA")).toBe("در مسیر دریایی");
    expect(shipmentStatusLabel("IN_CLEARANCE")).toBe("در حال ترخیص");
  });
});
