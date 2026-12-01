# Transport Batch Transactions and SMS Outbox

## Requirements

- Voyage loading, voyage milestones, carrier-trip departure, and carrier-trip arrival remain all-or-nothing transactions across the full active manifest.
- Batch operations lock the parent voyage/trip and lock affected ShipmentCases in deterministic ID order before validating and applying transitions.
- Each ShipmentCase transition creates exactly one status-history record. Each associated vehicle receives exactly one SMS outbox event for each customer-notifiable transition, with the existing per-history/status/vehicle idempotency key.
- Batch transitions load current customer relationships once and retrieve the latest active SMS template once per milestone. All events in one milestone use that template version. Missing or invalid recipients and missing templates continue to produce the existing skipped-event reasons.
- Status changes, status history, SMS outbox events, milestone timestamps, parking history, and transport-leg completion commit or roll back together. The transaction timeout is not increased as a substitute for reducing query count.
- Retrying a failed transaction must not leave partial history or SMS records. Replaying a committed transition must be rejected by the current state guards without creating duplicate records.
- Database uniqueness permits one SMS event per vehicle per status history and event type. The separate unique idempotency key remains authoritative for duplicate prevention.

## Acceptance criteria

1. Loading a multi-case manifest uses one locked case-set read, one active-customer read, one template lookup, and batch writes for status history and SMS events.
2. Multiple vehicles in one case receive distinct SMS events and idempotency keys; no schema uniqueness constraint prevents the second vehicle event.
3. Missing customer, invalid phone, and missing template cases persist the correct skipped events with no recipient leakage.
4. Invalid status or closed case in any manifest member prevents all milestone/status/history/outbox changes.
5. Failure while writing history, SMS events, parking history, or transport legs rolls back the complete transaction.
6. Voyage departure/arrival and carrier departure/arrival use the same batch transition path and preserve their existing guards and status history semantics.
7. A repeated committed loading request creates no second status history or SMS event.

## Relevant tests

- `lib/transport/batch-transition.test.ts`
- Transport service/API tests for voyage milestones and carrier-trip departure/arrival

