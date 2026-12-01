# Shipment Handover, Closure, ETA, and Parking Specification

Scope: PRD P4-07 through P4-10. No GitHub Issue identifier or separate approved issue was supplied; this specification maps the requested Phase 5 work to those PRD requirements and their focused service/API acceptance checks.

## Business rules and invariants

- `ShipmentCase.status` remains the only operational status. `ShipmentCase.lifecycle` remains `OPEN` or `CLOSED`; closure is not a status.
- Clearance responsibility is a nullable `CUSTOMER` or `COMPANY` value on the ShipmentCase. It is distinct from vehicle customer assignment. Every change records prior/new value, reason, actor, and timestamp.
- CUSTOMER cannot be selected after company clearance starts or completes. COMPANY cannot be selected after handover or closure. Closed cases are immutable through ordinary operational endpoints.
- Company clearance uses the existing ClearanceProcess. Customer clearance does not require or create one. Company `IN_CLEARANCE` and `CLEARED` transitions require COMPANY responsibility.
- Handover belongs to one case, requires recipient, date, and authenticated employee, and is unique per case. The recipient is an independent party name and need not be the current customer. No file upload or correction/deletion workflow is provided.
- Both branches require `ARRIVED_BEHIND_FENCE`, responsibility, and handover before closure. COMPANY additionally requires completed ClearanceProcess and `CLEARED`. CUSTOMER remains `ARRIVED_BEHIND_FENCE` after closure.
- Closure is a row-locked transaction recording lifecycle, actor, timestamp, and optional reason. A second closure conflicts. Status, transport, customer, clearance, and audit histories are retained.
- Handover may include an explicit close choice. When selected, handover is created first and the case is closed in the same transaction only if all existing closure guards pass. Without that choice, handover leaves the case open. Closure is never automatic.
- ETA is a manually entered estimate. Each revision preserves prior/new timestamp, actor, time, and optional reason; no prediction or tracking is implied.
- Parking is free text, recorded after behind-fence arrival. Each update/correction preserves prior/new value, actor, time, and optional reason. GPS is out of scope.

## State transitions

```text
OPEN + ARRIVED_BEHIND_FENCE + CUSTOMER + handover -> CLOSED
OPEN + ARRIVED_BEHIND_FENCE + COMPANY -> IN_CLEARANCE -> CLEARED + handover -> CLOSED
```

No new operational status is introduced. Corrections to handover/closure have no approved workflow and are not supported.

## API contracts

All routes require the existing authenticated employee session and Zod validation; employee role rules remain the existing all-staff operational edit policy.

| Route | Input | Result |
| --- | --- | --- |
| `PATCH /api/shipment-cases/[id]/clearance-responsibility` | `{ responsibility: CUSTOMER\|COMPANY, reason }` | Updated responsibility history |
| `POST /api/shipment-cases/[id]/handover` | `{ recipientName, handedOverAt, notes? }` | One handover, 201 |
| `POST /api/shipment-cases/[id]/handover` | `{ recipientName, handedOverAt, notes?, closeCase?: boolean, closureReason? }` | One handover; optionally closes the case atomically after handover |
| `POST /api/shipment-cases/[id]/close` | `{ reason? }` | Closed case |
| `PATCH /api/shipment-cases/[id]/eta` | `{ estimatedArrivalAt, reason? }` | ETA history revision |
| `PATCH /api/shipment-cases/[id]/parking` | `{ parkingLocation, reason? }` | Parking history revision |

Validation errors return 400, missing session 401, missing case 404, and business conflicts 409. Writes lock the ShipmentCase row; multi-record operations use a Prisma transaction. Existing case detail GET exposes histories.

## Acceptance criteria and focused checks

1. CUSTOMER case arrives behind fence, selects CUSTOMER, records handover, and closes without a ClearanceProcess or operational status change.
2. COMPANY case selects COMPANY, starts/completes existing clearance, records handover, and closes only while status is CLEARED.
3. Closure before arrival, without responsibility/handover, or before required company clearance conflicts; duplicate closure and unauthorized calls are rejected.
4. Two ETA revisions and parking correction retain both old/new values and actor attribution.
5. Any operational mutation on a closed case conflicts, and histories remain queryable.
6. Vehicle, shipment, and clearance details expose the relevant lifecycle, responsibility, ETA, parking, handover, closure, history, and case link in Persian RTL.
7. Explicit close-after-handover creates exactly one handover before closure; failed closure guards roll back both records. Omitting the close choice preserves the separate open-case path.

## Open decisions

- **OPEN DECISION:** GitHub Issue number/link was not supplied in the project/session; associate this spec with the approved Phase 4 issue before merge.
- **OPEN DECISION:** No correction/reversal workflow for a recorded handover or closure is defined. These records are immutable through current APIs.
- **OPEN DECISION:** Whether ETA revision should remain allowed after behind-fence arrival is unspecified; implementation allows it on any active non-cleared case.
