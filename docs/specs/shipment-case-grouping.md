# Shipment Case and Manifest Specification

Scope: one independent shipment case per vehicle, grouped operationally by a vessel shipment until Bandar Lengeh arrival and then presented through customer worklists. The vessel-shipment workflow is active. The legacy voyage module is permanently disabled for new UI/API operations and remains only for retained historical records.

## Domain rules

- A ShipmentCase belongs to exactly one Vehicle. A vehicle may have any number of historical cases but at most one open case.
- Status history, lifecycle, clearance process, handover, closure, and transport progression belong to the individual case/vehicle. A vessel shipment supplies a shared operational control whose changes are applied as individual case transitions; individual exceptions remain possible.
- Each confirmed manifest upload creates a distinct vessel shipment, even when vessel names match. Active vessel grouping ends at confirmed Bandar Lengeh arrival. Afterward, customer worklists group cases by current service-customer assignment without creating a customer parent case or shared customer status.
- Voyages and carrier trips accept multiple ShipmentCases. Each assigned case contributes one vehicle to a carrier's capacity. Manifests expand to show each case identifier and vehicle identifier/chassis details.
- Case membership is fixed at creation. Creation locks the selected vehicle, rejects an existing open case, and writes the case and initial history in one transaction.
- Voyage/trip assignment validates all cases and preserves existing all-or-nothing batch transitions, eligibility, active-leg, duplicate, assignment-history, and capacity rules.
- Each vessel status change locks the vessel and atomically updates its status/history, eligible case statuses/history, and arrival markers for transitioned cases. Ineligible cases are returned as skipped IDs. Operational transactions do not generate SMS events; historical SMS records remain for audit.
- A vessel shipment owns the optional positive-integer part number; all assigned cases resolve their vessel name and part through that shipment. Different import batches remain distinct even when vessel name and part match.
- When a case has multiple vessel assignments, display and filter by its most recent assignment. Vehicle-level views use the open case, or the latest case when none is open. Historical assignments remain available in detail history.
- Part updates are allowed at every vessel status, including after Bandar Lengeh unloading. They append old/new values, actor, and timestamp to part history without changing shipment/case status, assignments, ownership, costs, or case lifecycle. A blank update clears the part.

## API and UI contract

`POST /api/shipment-cases` accepts `{ vehicleId, clearanceResponsibility?, notes? }`; estimated arrival is not required for intake. Shipment detail/search results expose one vehicle. Vessel shipment and carrier-trip manifests accept multiple distinct eligible case IDs and show public case and vehicle identifiers.

## Acceptance criteria

1. `lib/transport/validation.test.ts` rejects missing vehicle IDs and multi-vehicle case payloads.
2. Case creation locks one vehicle and atomically creates one case, public identifier, vehicle association, and initial status history; an already-open case is rejected.
3. Database constraints require a vehicle on every case and prevent multiple open cases per vehicle while allowing closed historical cases.
4. Voyage/trip selectors, edit flows, and details support multiple cases and show each associated vehicle.
5. Vessel status changes run in one serializable transaction, preserve each changed case's history, and return changed/skipped IDs. A write failure rolls back the vessel and case changes together.
6. Capacity is the count of assigned cases/vehicles; duplicate assignments and invalid case eligibility remain rejected.

## Migration and compatibility

The data migration retains the original ShipmentCase ID and linked records for the vehicle with the earliest membership timestamp (tie-break by vehicle ID), then creates a singleton case for each additional vehicle. It clones case-scoped histories, clearance process/steps/history, handover, assignment history, transport legs, and each vehicle's SMS snapshots to the corresponding case. Clone lineage is recorded. Vehicle-owned costs/payments remain attached to their vehicles and are not duplicated.

Before applying to production, run the read-only census/dry-run, report every mapping and reconciliation count, and obtain owner sign-off. Orphaned cases, conflicting open cases, or any shared financial relation without an approved allocation are excluded and require an explicit resolution. Preserve timestamps, actors, references, and audit history; do not send historical SMS again.

## Resolved decisions

- The repository workbook is the source for the Persian manifest structure documented in `vehicle-excel-import.md`; only its Persian vehicle worksheet is imported. Vessel name is entered in the import form.
- A bulk vessel transition updates only open cases whose next canonical sequential status matches the requested milestone. Other cases are returned as skipped. The case status is checked again at write time; serializable conflicts abort the whole vessel transaction with a reload-and-review error.
- Search uses partial vessel-name and part-number matching; dedicated vessel-name and part filters match exact values and combine with existing date/search filters before pagination. Exports use identical filters.
