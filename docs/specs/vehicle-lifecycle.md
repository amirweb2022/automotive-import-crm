# Vehicle and Shipment Case Lifecycle

This specification follows `docs/PRD.md`, the domain glossary, and [ADR-P7-01](../decisions/ADR-P7-01-single-vehicle-shipment-cases.md).

Owner direction (4 December 2026): customer tracking pages use permanent tracking links with status visibility rules. SMS interfaces/APIs and notification enqueueing are disabled; historical SMS data is retained.

## Public customer tracking

- Each public vehicle card also displays the exact stored chassis string under «شماره شاسی». Null and empty values display «ثبت نشده»; other values, including leading zeroes and mixed characters, are displayed without formatting or truncation.
- `/track/[token]` is a standalone, read-only public page. It renders no staff navigation, dashboard/internal links, controls, customer contact details, costs/payments, notes, or operational histories.
- The unguessable permanent customer tracking token scopes all data to that customer. Only vehicles with a current customer relationship and an `OPEN` ShipmentCase are listed. Payment state and current shipment status do not affect visibility; closing a case removes it and reopening it makes it visible again. The link remains valid for customers with no open cases.
- Each vehicle card shows its customer-safe vehicle description, current shipment status, latest status date, and the latest parking location for that case. Missing location is shown as «محل پارک هنوز مشخص نشده است».
- Staff pages and internal APIs require server-side employee authentication. Admin functions additionally require ADMIN authorization; hiding navigation is not an access control.

## Status correction and case lifecycle

- Authenticated employees may set any canonical vehicle shipment status directly, including skipping or returning across statuses. Status history is append-only and records previous status, new status, actor, and canonical timestamp.
- Manual selection of `IN_CLEARANCE` requires COMPANY responsibility and an existing clearance process. Manual selection of `CLEARED` additionally requires that process to be complete. Clearance-owned transitions retain their process checks.
- Vessel and carrier manifest operations keep their existing eligibility, assignment, capacity, active-leg, and atomicity rules. Status correction does not close a case, create or erase transport assignments, or erase clearance, handover, or status history.
- Case closure remains a separate operation. Reopening is an explicit audited lifecycle operation, conflicts if another case for the same vehicle is already open, and never removes closure history.
- Parking location is maintained per ShipmentCase, can be revised by employees after behind-fence arrival, and retains its revision history.

## Acceptance criteria and regression checks

1. `app/track/[token]/page.test.tsx` verifies no internal navigation/controls, token-scoped customer data, and no exposure of notes, costs, or unrelated customer records.
2. Public tracking lists every open case through behind-fence arrival regardless of payment completion; closed cases disappear and reopened cases return. Customers with zero open cases retain the page/link.
3. Parking updates are case-specific, shown on the matching card, and show the Persian missing-location text when absent.
4. `lib/transport/status-transition.test.ts` and `lib/transport/manual-status.test.ts` cover forward, backward, skipped statuses, clearance guards, actor attribution, and preserved history. Bulk updates retain per-case outcomes.
5. Case close/reopen service tests verify visibility lifecycle, conflict checks, and append-only closure/reopen audit history.
6. Route tests verify unauthenticated access is rejected for dashboard data and internal APIs; ADMIN-only operations reject EMPLOYEE users.
7. Tracking page tests verify exact chassis display, the Persian empty-value label, RTL output, and continued read-only rendering.

## Customer-selective status updates

- On `/customers/[id]`, only a vehicle with a current relationship to that customer and one open ShipmentCase is selectable. Historical relationships and vehicles without an open case remain visible but cannot be selected.
- Staff may select individual vehicles, toggle selection, select all eligible vehicles, or clear selection. A selected count, checkmark, distinct selected-card styling, keyboard operation, and Persian loading/result/error feedback are provided.
- The API accepts selected vehicle IDs and a canonical target status. It validates customer ownership and open-case membership while holding the relevant rows in one transaction. Invalid membership or existing status-rule failure rolls back the whole request; unselected vehicles and cases are not modified.
- Existing manual status and clearance rules remain authoritative. Every changed case gets actor-attributed append-only status history. Cases already at the target status are no-ops, making request retries safe from duplicate history entries.
- Regression coverage is in `components/customers/customer-bulk-status.test.tsx`, `app/api/customers/[id]/status/route.test.ts`, and `lib/transport/service.pg.test.ts`.

See `shipment-handover-closure.md` for closure prerequisites and `shipment-case-grouping.md` for manifest eligibility and assignment invariants.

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
