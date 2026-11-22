import type { ShipmentStatus } from "@/generated/prisma/client";

/** PRD customer-notifiable operational status transitions; initial case state and metadata changes are excluded. */
export const customerNotifiableTransitions = [
  { from: "RECEIVED_IN_DUBAI", to: "LOADED_ON_VESSEL" },
  { from: "LOADED_ON_VESSEL", to: "AT_SEA" },
  { from: "AT_SEA", to: "UNLOADED_AT_LENGEH" },
  { from: "UNLOADED_AT_LENGEH", to: "WAITING_FOR_CARRIER" },
  { from: "WAITING_FOR_CARRIER", to: "IN_TRANSIT_TO_DESTINATION" },
  { from: "IN_TRANSIT_TO_DESTINATION", to: "ARRIVED_BEHIND_FENCE" },
  { from: "ARRIVED_BEHIND_FENCE", to: "IN_CLEARANCE" },
  { from: "IN_CLEARANCE", to: "CLEARED" },
] as const satisfies readonly { from: ShipmentStatus; to: ShipmentStatus }[];
