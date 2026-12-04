export const shipmentStatusSequence = [
  "RECEIVED_IN_DUBAI",
  "LOADED_ON_VESSEL",
  "AT_SEA",
  "UNLOADED_AT_LENGEH",
  "WAITING_FOR_CARRIER",
  "IN_TRANSIT_TO_DESTINATION",
  "ARRIVED_BEHIND_FENCE",
  "IN_CLEARANCE",
  "CLEARED",
] as const;

export type ShipmentStatusCode = (typeof shipmentStatusSequence)[number];
const manualTransportStatuses = new Set<ShipmentStatusCode>(shipmentStatusSequence.slice(0, 7));

export function nextShipmentStatus(status: string): ShipmentStatusCode | null {
  const next = followingShipmentStatus(status);
  return next && manualTransportStatuses.has(next) ? next : null;
}

export function followingShipmentStatus(status: string): ShipmentStatusCode | null {
  const index = shipmentStatusSequence.indexOf(status as ShipmentStatusCode);
  return index < 0 ? null : shipmentStatusSequence[index + 1] ?? null;
}

export function isManualTransportStatus(status: string): status is ShipmentStatusCode {
  return manualTransportStatuses.has(status as ShipmentStatusCode);
}

export function isShipmentStatus(status: string): status is ShipmentStatusCode {
  return shipmentStatusSequence.includes(status as ShipmentStatusCode);
}
