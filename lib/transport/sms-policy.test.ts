import { describe, expect, it } from "vitest";
import { customerNotifiableTransitions } from "./sms-policy";
describe("customer SMS transition allowlist", () => {
  it("contains every customer-relevant operational milestone and clearance transition", () => {
    expect(customerNotifiableTransitions).toEqual([
      { from: "RECEIVED_IN_DUBAI", to: "LOADED_ON_VESSEL" },
      { from: "LOADED_ON_VESSEL", to: "AT_SEA" },
      { from: "AT_SEA", to: "UNLOADED_AT_LENGEH" },
      { from: "UNLOADED_AT_LENGEH", to: "WAITING_FOR_CARRIER" },
      { from: "WAITING_FOR_CARRIER", to: "IN_TRANSIT_TO_DESTINATION" },
      { from: "IN_TRANSIT_TO_DESTINATION", to: "ARRIVED_BEHIND_FENCE" },
      { from: "ARRIVED_BEHIND_FENCE", to: "IN_CLEARANCE" },
      { from: "IN_CLEARANCE", to: "CLEARED" },
    ]);
  });
  it("excludes initial case creation and non-status edits", () => {
    expect(customerNotifiableTransitions.map(t => t.to)).not.toContain("RECEIVED_IN_DUBAI");
    expect(customerNotifiableTransitions).toHaveLength(8);
  });
});
