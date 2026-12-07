import { describe, expect, it } from "vitest";
import { formatManufacturingYear, vehicleStatusLabel } from "./presentation";

describe("vehicle presentation", () => {
  it("formats manufacturing years as ungrouped ASCII digits", () => {
    expect(formatManufacturingYear(2026)).toBe("2026");
    expect(formatManufacturingYear(null)).toBe("ثبت نشده");
  });

  it("uses Persian labels for known and unknown shipment statuses", () => {
    expect(vehicleStatusLabel("AT_SEA")).toBe("در مسیر دریایی");
    for (const status of ["RECEIVED_IN_DUBAI", "LOADED_ON_VESSEL", "AT_SEA", "QUEUED_FOR_UNLOADING", "UNLOADED_AT_LENGEH", "READY_FOR_LOADING_AT_LENGEH", "WAITING_FOR_CARRIER", "IN_TRANSIT_TO_DESTINATION", "ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED"]) {
      expect(vehicleStatusLabel(status)).not.toBe(status);
    }
    expect(vehicleStatusLabel("FUTURE_STATUS")).toBe("وضعیت نامشخص");
  });
});
