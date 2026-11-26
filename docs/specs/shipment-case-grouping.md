# Shipment Case Vehicle Grouping Specification

Scope: Extend shipment case creation to group multiple vehicles while preserving the shared case lifecycle defined in the [handover and closure specification](shipment-handover-closure.md).

## Domain rules

- A ShipmentCase contains one or more vehicles. A vehicle may have multiple historical cases, but at most one open case.
- Case status, lifecycle, ETA, clearance responsibility, handover, closure, and transport progression are shared by all vehicles in the case. Vehicles requiring different case-level values or separate transport movements belong in separate cases.
- A case's vehicles move together on each voyage and carrier trip. Manifests assign cases; displayed vehicle manifests expand each case to its full vehicle set. Carrier capacity is measured in vehicles, not cases.
- Creating a case requires a non-empty, unique vehicle ID list. Creation and all memberships are one transaction. If any selected vehicle is missing or already has an open case, no case or membership is created.
- Memberships are established at case creation and are immutable through ordinary operations. Existing case/vehicle associations and closed-case history are preserved.
- A case status transition creates one case status-history record and queues the existing vehicle-specific SMS behavior independently for each associated vehicle's current valid customer. Per-vehicle SMS idempotency keys remain unique.

## API and UI contract

`POST /api/shipment-cases` accepts `{ vehicleIds: string[], estimatedArrivalAt?, clearanceResponsibility?, notes? }` and returns the created case with its associated vehicles. The vehicle selector searches eligible vehicles by chassis/VIN and vehicle details, allows multiple selections, prevents duplicate selection, and permits removal before submission. Labels and interaction remain Persian-first and RTL.

Case list/detail, vehicle detail, voyage and carrier manifests, and vehicle/case selection queries expose the complete vehicle membership. Voyage and carrier assignment APIs continue to accept shipment case IDs; each case is assigned once and its vehicle list travels together.

## Acceptance criteria and checks

1. `lib/transport/validation.test.ts`: reject missing, empty, malformed, and duplicate `vehicleIds`; accept a unique multi-vehicle list.
2. `lib/transport/create-case.test.ts`: persist one case and all memberships; reject a missing or already-open vehicle atomically; lock selected vehicles in deterministic order.
3. `components/transport/vehicle-multi-selector.test.tsx` and `components/transport/create-form-client.test.tsx`: search, add, remove, deduplicate, and submit all selected vehicle IDs.
4. `lib/transport/phase5.test.ts`: one case transition with multiple vehicles records one case transition and vehicle-specific notification events with distinct idempotency keys.
5. `lib/transport/create-trip.test.ts` and transport API/component checks: case assignment transitions once, manifests show all member vehicles, and carrier capacity counts the vehicles across selected cases.
6. Migration verification: every pre-existing `shipment_cases.vehicle_id` becomes one membership, with original case, assignment, and history records retained.

## Migration and compatibility

Backfill one membership from each existing `shipment_cases.vehicle_id` before removing that column. Preserve voyage/trip assignment identities and audit timestamps while converting their relationship to case-level assignments. No historical cases, memberships, assignments, histories, or SMS events are deleted. Existing GET responses expose `vehicles`; POST clients use `vehicleIds`.

## Open decisions

None. Shared case fields and movement, one open case per vehicle, creation-only membership, per-vehicle SMS, and all-or-nothing creation were confirmed by the project owner on 26 November 2026.
