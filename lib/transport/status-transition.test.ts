import { describe, expect, it } from "vitest";
import { isShipmentStatus, nextShipmentStatus, shipmentStatusSequence } from "./status-transition";

describe("sequential shipment milestones", () => {
  it("keeps the current approved order and does not make clearance manually selectable", () => {
    expect(shipmentStatusSequence).toEqual([
      "RECEIVED_IN_DUBAI", "LOADED_ON_VESSEL", "AT_SEA", "UNLOADED_AT_LENGEH",
      "WAITING_FOR_CARRIER", "IN_TRANSIT_TO_DESTINATION", "ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED",
    ]);
    expect(nextShipmentStatus("RECEIVED_IN_DUBAI")).toBe("LOADED_ON_VESSEL");
    expect(nextShipmentStatus("ARRIVED_BEHIND_FENCE")).toBeNull();
    expect(nextShipmentStatus("CLEARED")).toBeNull();
    expect(isShipmentStatus("CLEARED")).toBe(true);
    expect(isShipmentStatus("INVALID")).toBe(false);
  });
});
