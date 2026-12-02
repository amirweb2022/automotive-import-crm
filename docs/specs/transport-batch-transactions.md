# Transport Batch Transactions and SMS Outbox

## Requirements

- Voyage loading/milestones and trip departure/arrival are all-or-nothing across the active shipment-case manifest.
- A shipment case represents one vehicle. Lock the parent voyage/trip and affected cases in deterministic ID order before validation and transition.
- Each transitioned case gets one status-history row. Each customer-notifiable transition produces one SMS outbox event for that case's vehicle, using the existing per-history/status/vehicle idempotency key.
- Load customer relationships once and the active template once per milestone. Events in one milestone use the same template version.
- Status, history, outbox, milestone timestamps, parking history, and leg completion commit or roll back together. Keep query count bounded; do not increase timeout as a substitute.
- Status placeholders are rendered via the centralized Persian status-label map. Template validation rejects literal internal status enum values so they cannot leak to customers.
- Replays are rejected by state guards and cannot duplicate histories or SMS events. Per-vehicle status history uniqueness and idempotency keys remain database enforced.

## Acceptance criteria

1. A multi-case manifest uses a locked case-set read, one active-customer read, one template lookup, and batched history/outbox writes.
2. A single case has one vehicle and one per-case SMS event; separate cases for distinct vehicles retain independent histories and events.
3. Missing customer, invalid phone, or missing template persists the existing skipped-event reason without recipient leakage.
4. Any invalid or closed case prevents all manifest changes.
5. Failure in history, SMS, parking, or leg writes rolls back the milestone.
6. Voyage and trip transitions share the batch path and preserve existing guards.
7. A committed retry creates no duplicate history or SMS event.

## Relevant tests

- `lib/transport/batch-transition.test.ts`
- `lib/transport/sms-policy.test.ts`
- `lib/transport/status-labels.test.ts`
- Voyage and carrier trip service/API regression tests
