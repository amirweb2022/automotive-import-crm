import { describe, expect, it } from "vitest";
import { followingShipmentStatus, isShipmentStatus, nextShipmentStatus, shipmentStatusSequence } from "./status-transition";
import { manualStatusTransitionSchema } from "./validation";

describe("shipment status catalog", () => {
  it("uses the approved order and excludes the retired status from update targets", () => {
    expect(shipmentStatusSequence).toEqual([
      "RECEIVED_IN_DUBAI", "LOADED_ON_VESSEL", "AT_SEA", "QUEUED_FOR_UNLOADING",
      "UNLOADED_AT_LENGEH", "READY_FOR_LOADING_AT_LENGEH", "IN_TRANSIT_TO_DESTINATION",
      "ARRIVED_BEHIND_FENCE", "IN_CLEARANCE", "CLEARED",
    ]);
    expect(shipmentStatusSequence).not.toContain("WAITING_FOR_CARRIER");
    expect(nextShipmentStatus("AT_SEA")).toBe("QUEUED_FOR_UNLOADING");
    expect(nextShipmentStatus("UNLOADED_AT_LENGEH")).toBe("READY_FOR_LOADING_AT_LENGEH");
    expect(nextShipmentStatus("ARRIVED_BEHIND_FENCE")).toBeNull();
    expect(nextShipmentStatus("CLEARED")).toBeNull();
    expect(isShipmentStatus("CLEARED")).toBe(true);
    expect(isShipmentStatus("WAITING_FOR_CARRIER")).toBe(false);
    expect(isShipmentStatus("INVALID")).toBe(false);
    expect(followingShipmentStatus("WAITING_FOR_CARRIER")).toBe("IN_TRANSIT_TO_DESTINATION");
    expect(manualStatusTransitionSchema.safeParse({ status: "QUEUED_FOR_UNLOADING" }).success).toBe(true);
    expect(manualStatusTransitionSchema.safeParse({ status: "WAITING_FOR_CARRIER" }).success).toBe(false);
  });
});
