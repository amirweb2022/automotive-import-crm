# Shipment Case and Manifest Specification

Scope: one independent shipment case per vehicle, with multi-case sea voyage and carrier-trip manifests. Replaces the previously approved multi-vehicle case model.

## Domain rules

- A ShipmentCase belongs to exactly one Vehicle. A vehicle may have any number of historical cases but at most one open case.
- Status, status history, lifecycle, ETA, clearance process, handover, closure, and transport progression belong to the individual case/vehicle. No case-level state is shared across vehicles.
- Voyages and carrier trips accept multiple ShipmentCases. Each assigned case contributes one vehicle to a carrier's capacity. Manifests expand to show each case identifier and vehicle identifier/chassis details.
- Case membership is fixed at creation. Creation locks the selected vehicle, rejects an existing open case, and writes the case and initial history in one transaction.
- Voyage/trip assignment validates all cases and preserves existing all-or-nothing batch transitions, eligibility, active-leg, duplicate, assignment-history, and capacity rules.
- A status transition writes one status-history entry and one SMS event for that case's vehicle when the transition is customer-notifiable.

## API and UI contract

`POST /api/shipment-cases` accepts `{ vehicleId, estimatedArrivalAt?, clearanceResponsibility?, notes? }`. Shipment detail/search results expose one vehicle. Voyage and carrier-trip create/edit flows accept multiple distinct eligible case IDs, submit internal IDs, and show public case and vehicle identifiers in selectors and manifests.

## Acceptance criteria

1. `lib/transport/validation.test.ts` rejects missing vehicle IDs and multi-vehicle case payloads.
2. Case creation locks one vehicle and atomically creates one case, public identifier, vehicle association, and initial status history; an already-open case is rejected.
3. Database constraints require a vehicle on every case and prevent multiple open cases per vehicle while allowing closed historical cases.
4. Voyage/trip selectors, edit flows, and details support multiple cases and show each associated vehicle.
5. Batch milestones update every assigned case atomically; invalid membership or transition rolls back status, histories, outbox, milestones, and legs.
6. Capacity is the count of assigned cases/vehicles; duplicate assignments and invalid case eligibility remain rejected.

## Migration and compatibility

The data migration retains the original ShipmentCase ID and linked records for the vehicle with the earliest membership timestamp (tie-break by vehicle ID), then creates a singleton case for each additional vehicle. It clones case-scoped histories, clearance process/steps/history, handover, assignment history, transport legs, and each vehicle's SMS snapshots to the corresponding case. Clone lineage is recorded. Vehicle-owned costs/payments remain attached to their vehicles and are not duplicated.

Before applying to production, run the read-only census/dry-run, report every mapping and reconciliation count, and obtain owner sign-off. Orphaned cases, conflicting open cases, or any shared financial relation without an approved allocation are excluded and require an explicit resolution. Preserve timestamps, actors, references, and audit history; do not send historical SMS again.
