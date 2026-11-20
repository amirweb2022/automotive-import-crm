# ADR-P0-01: Vehicle, ShipmentCase, Status, and Notification Boundaries

- Status: Accepted
- Accepted: 2026-11-20
- Scope: P0-01 domain specification
- Source requirements: `docs/PRD.md` §§1, 4–7, 16–18

## Context

The PRD requires separate vehicle and shipment/case identifiers, allows for future repeat shipments, requires ownership and customer-assignment history, distinguishes customer from service buyer, requires customer-relevant status notifications, and tracks last-reported location. It does not fully define record ownership for operational status, case cardinality, or the notification recipient role.

## Accepted decisions

1. Operational status belongs to `ShipmentCase`, not `Vehicle`.
2. `ShipmentCase` has a separate lifecycle state: `Open` or `Closed`; closure follows document handover and is not itself an operational status.
3. A `Vehicle` may have multiple historical `ShipmentCase` records, but no more than one active case.
4. A `Vehicle` may exist without a `ShipmentCase`.
5. Operational status and last-reported physical location are separate concepts.
6. Ownership changes and customer assignments have independent histories. A sale explicitly records an ownership change when ownership transfers.
7. SMS recipients are the active `ShipmentCase`'s designated service customer, subject to recipient validity.
8. SMS is generated only for approved customer-notifiable status transitions.
9. Metadata updates, location corrections, and ETA changes do not independently trigger status SMS.
10. Create `ShipmentCase` when its transport process is initiated.
11. Preserve all prior `ShipmentCase` histories.

## PRD consistency check

No direct contradiction was found. Separate IDs, future repeat shipment capability, ownership/assignment history, distinctions between customer and service buyer, customer-relevant status notifications, manually reported location, and case closure after handover are supported by the PRD. The PRD does not explicitly establish status ownership, the one-active-case invariant, exact case creation timing, service-customer recipient selection, or the approved notification transition set; these are accepted domain clarifications, not requirements stated verbatim in the PRD.

## Consequences

Domain specifications use these accepted boundaries. They do not approve a database schema or resolve the still-open status catalog, valid-recipient rules, or exception behavior.
