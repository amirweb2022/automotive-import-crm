# Vehicle and Shipment Case Lifecycle

This specification follows `docs/PRD.md`, the domain glossary, and [ADR-P7-01](../decisions/ADR-P7-01-single-vehicle-shipment-cases.md).

Owner direction (4 December 2026): customer tracking pages use permanent tracking links with status visibility rules. SMS interfaces/APIs and notification enqueueing are disabled; historical SMS data is retained.

## Registration and case initiation

- Vehicles and shipment cases have separate permanent public identifiers. Internal IDs remain relationship keys only.
- A vehicle may have many historical shipment cases and at most one active case. Every shipment case belongs to exactly one vehicle; the vehicle owns its independent operational status, status history, clearance process, and case lifecycle.
- Vehicle chassis numbers remain searchable. Vehicle suffixes are not unique.
- A vehicle may exist without an active case. Creating another case is rejected while one is active.
- Ownership, customer assignment, and case history remain separate, effective-dated records. A company-owned vehicle may have no buyer.
- Corrections retain audit history. Dates are canonical timezone-aware timestamps in storage.

## Transport assignments

- A sea voyage can carry multiple eligible shipment cases. Loading, departure, and arrival transitions apply atomically to the full active case manifest and retain per-case history/SMS events.
- A land trip can carry multiple eligible shipment cases. Carrier capacity counts one vehicle per case; departure and arrival transitions apply atomically to the full active manifest.
- Cases and their single associated vehicle are shown together in manifests and details. Reassignments retain assignment history and prohibit conflicting active legs.
- Eligibility, destination, active-leg, capacity, and lifecycle guards remain in force for every selected case.

## Existing grouped cases and rollout

- The migration mapping retains the original case identifier for the earliest vehicle assignment (`assignedAt`, then vehicle ID); each other vehicle receives a new case and public identifier.
- Case-scoped histories, clearance data, assignments, transport legs, and SMS snapshots are copied with auditable source lineage. Existing SMS events are copied as records and are never resent.
- Financial data stays attached to its existing vehicle/cost/payment relationships. If census finds a shared financial relationship that cannot be retained as-is, stop for an explicit allocation decision.
- Before production apply, run the read-only census and dry run, reconcile all split mappings and relationship counts, and obtain owner sign-off. Do not apply to production without that approval. Migration must abort on orphan membership, multiple active cases per vehicle, or unhandled shared finance.

## Notifications

- No SMS is generated under the current owner direction. Historical SMS snapshots remain immutable and are never replayed.
- Status placeholders use centralized Persian labels. Existing sent, skipped, and failed snapshots are immutable; queued events containing an English status may be localized only after the migration dry run identifies them.
- Metadata, ETA, assignment, and location edits do not independently generate status SMS.

## Open decisions

- **OPEN DECISION:** Exact responsibility/actor point for recording customer versus company clearance, where not specified by the clearance workflow.
