# Statuses and Transitions

This specification follows the accepted boundaries in [ADR-P0-01](../decisions/ADR-P0-01-domain-boundaries.md). The PRD identifies workflow milestones but does not provide a complete approved status catalog.

## Separate state concepts

- **ShipmentCase operational status** records progress through transport/clearance. It is not stored as Vehicle status.
- **ShipmentCase lifecycle state** is `Open` or `Closed`. It is separate from operational status; closure follows document handover.
- **Physical location** is the last-reported location of the vehicle. Destination, parking location, and ETA are not operational status by themselves. Location corrections do not independently change status.
- A vehicle can exist without a case; it can have multiple historical cases and no more than one active case. Prior case histories remain preserved.

## PRD-supported status milestones and branch

The Phase 2 scope approves these canonical operational statuses:

`RECEIVED_IN_DUBAI`, `LOADED_ON_VESSEL`, `AT_SEA`, `UNLOADED_AT_LENGEH`, `WAITING_FOR_CARRIER`, `IN_TRANSIT_TO_DESTINATION`, `ARRIVED_BEHIND_FENCE`, `IN_CLEARANCE`, and `CLEARED`.

For Phase 2, `IN_CLEARANCE` and `CLEARED` are defined for future use only; clearance operations are not implemented. Do not treat assignment, location, ETA, or metadata updates as status transitions.

The explicit Phase 2 transition policy is linear and rejects skipping milestones:

| Current | Next | Trigger |
| --- | --- | --- |
| `RECEIVED_IN_DUBAI` | `LOADED_ON_VESSEL` | Vessel assignment/loading confirmation |
| `LOADED_ON_VESSEL` | `AT_SEA` | Recorded voyage departure |
| `AT_SEA` | `UNLOADED_AT_LENGEH` | Recorded voyage arrival and unloading |
| `UNLOADED_AT_LENGEH` | `WAITING_FOR_CARRIER` | Explicit staff status transition |
| `WAITING_FOR_CARRIER` | `IN_TRANSIT_TO_DESTINATION` | Recorded carrier trip departure |
| `IN_TRANSIT_TO_DESTINATION` | `ARRIVED_BEHIND_FENCE` | Authenticated employee confirms arrival |

Each transition records prior/next status, employee actor, timestamp, and optional reason. SMS is not sent in Phase 2.

The only named operational status values in the PRD are `In Clearance` and `Cleared`, on the company-clearance branch:

| Transition | Guard / result |
| --- | --- |
| `In Clearance` -> `Cleared` | Company-managed clearance is complete. |

Customer-managed clearance has no named clearance status in the PRD. For either branch, document handover precedes changing the case lifecycle state to `Closed`. `Closed` is not an operational status.

## Supported workflow constraints

1. Voyage loading/departure is from Dubai toward Bandar Lengeh.
2. An authorized employee confirms Bandar Lengeh arrival/unloading; no manager approval is required.
3. A carrier trip may include multiple vehicles/cases but has one common destination.
4. An employee confirms destination arrival behind the customs fence without manager approval.
5. Customer-clearance branch: document handover -> case lifecycle state `Closed`.
6. Company-clearance branch: `In Clearance` -> `Cleared` -> document handover -> case lifecycle state `Closed`.
7. Reassignment retains prior voyage/carrier assignment history and avoids conflicting concurrent active assignments.
8. Corrections must be traceable and must not silently rewrite event history.

## Exceptions and transition policy gaps

The PRD calls out holds, destination changes, reassignment, cancellation and corrections, but does not specify a complete transition matrix or authorization policy.

- Port hold/staging: hold is possible; status effect, release conditions and notification behavior are `OPEN DECISION`.
- Destination change: allowed timing, actor, history representation and status/SMS effect are `OPEN DECISION`.
- Cancellation: eligibility, resulting case lifecycle state, assignment effect and SMS handling are `OPEN DECISION`.
- Correction: reason and auditability are required; whether a correction creates/reverses status and SMS behavior are `OPEN DECISION`.
- Transport legs: Kish/Qeshm may include road and additional sea legs; leg-level status names and transfer events are `OPEN DECISION`.
- **OPEN DECISION:** policy for optional additional/repeated route legs beyond the common Dubai-to-Lengeh-to-destination route, including which statuses represent transfers. Phase 2 records ordered legs but does not provide a route planner or clearance operations.

## Status SMS coupling

SMS is generated only for approved customer-notifiable ShipmentCase status transitions, and is addressed to the active case's designated service customer if valid. Metadata changes, location corrections, ETA changes, and historical transitions for a newly assigned service customer do not independently trigger/send status SMS. Missing recipients, provider failures, retries and duplicates must be recorded/handled. The approved transition set, recipient validity, templates, and exception-event rules remain `OPEN DECISION`.

## Manual transport milestone updates

- Authenticated employees may change an open ShipmentCase status through the case detail control without a voyage, carrier trip, or active transport assignment.
- The control presents the complete Persian status catalog, selects the persisted status, enables only the next status in the existing sequential transition map, and disables all other statuses.
- `IN_CLEARANCE` and `CLEARED` remain exclusively controlled by the existing company-clearance process. Customer responsibility, clearance process existence/completion, and case lifecycle guards remain server-enforced.
- Every accepted manual transition uses the existing transactional status transition service: update current status, create one attributed status history entry, and create the existing eligible SMS outbox event with its existing idempotency constraints.
- Manual transitions do not add status values or change transition order. Transport assignment presence is not a precondition for the transport milestone transitions.
- Acceptance checks: next transition accepted without transport assignment; skipped/backward transition rejected; closed case rejected; clearance status cannot be changed through the manual endpoint; actor/history/SMS event committed atomically and duplicates rejected.
