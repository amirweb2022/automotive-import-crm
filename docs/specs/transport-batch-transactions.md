# Transport Batch Transactions and SMS Outbox

## Requirements

- Voyage loading/milestones and trip departure/arrival are all-or-nothing across the active shipment-case manifest.
- A shipment case represents one vehicle. Lock the parent voyage/trip and affected cases in deterministic ID order before validation and transition.
- Each transitioned case gets one status-history row. Each customer-notifiable transition produces one SMS outbox event for that case's vehicle, using the existing per-history/status/vehicle idempotency key.
- Load customer relationships once and the active template once per milestone. Events in one milestone use the same template version.
- Status, history, outbox, milestone timestamps, parking history, and leg completion commit or roll back together. Keep query count bounded; do not increase timeout as a substitute.
- Status placeholders are rendered via the centralized Persian status-label map. Template validation rejects literal internal status enum values so they cannot leak to customers.
- Replays are rejected by state guards and cannot duplicate histories or SMS events. Per-vehicle status history uniqueness and idempotency keys remain database enforced.
- Milestone APIs return JSON envelopes for success and failure. Browser clients tolerate empty or malformed response bodies, prevent concurrent repeat submissions, and refresh the affected manifest after a successful response.
- Vessel shipment status changes lock the vessel and its active assigned cases, validate the entire manifest, then batch-update all case statuses and insert one status-history row per case in the same transaction as the vessel status and vessel history. An ineligible case rejects the entire operation.
- Excel imports create their vessel shipment only when at least one eligible row remains to persist. Duplicate-only or invalid-only batches do not create empty vessel records. Distinct batches with the same vessel name remain valid separate shipments.

## Acceptance criteria

1. A multi-case manifest uses a locked case-set read, one active-customer read, one template lookup, and batched history/outbox writes.
2. A single case has one vehicle and one per-case SMS event; separate cases for distinct vehicles retain independent histories and events.
3. Missing customer, invalid phone, or missing template persists the existing skipped-event reason without recipient leakage.
4. Any invalid or closed case prevents all manifest changes.
5. Failure in history, SMS, parking, or leg writes rolls back the milestone.
6. Voyage and trip transitions share the batch path and preserve existing guards.
7. A committed retry creates no duplicate history or SMS event.
8. Empty or malformed HTTP bodies never cause a JSON parsing exception in the browser; successful loading refreshes manifest data, and rapid repeated clicks submit only one mutation.
9. Vessel loading for a 56-case manifest performs bounded batched status/history writes; any invalid case or failed write leaves all case and vessel statuses unchanged.
10. An import batch with no eligible rows creates no vessel, while separate eligible batches with the same vessel name can each create a shipment.

## Relevant tests

- `lib/transport/batch-transition.test.ts`
- `lib/transport/sms-policy.test.ts`
- `lib/transport/status-labels.test.ts`
- Voyage and carrier trip service/API regression tests
- `lib/http/response-json.test.ts`
