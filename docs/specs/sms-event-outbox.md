# Archived: SMS Event Outbox Specification

Superseded by the owner direction dated 5 December 2026. SMS is no longer part of the application; SMS APIs, UI, service code, and tests have been removed. This file is retained as a historical design record only. Do not implement or migrate this functionality. Customer notifications are provided through the permanent tracking links described in [tracking-links.md](tracking-links.md).

Scope: PRD FR-09 and P5-04 through P5-08. No GitHub Issue identifier was supplied. Coverage is in `lib/sms/validation.test.ts`, `lib/transport/sms-policy.test.ts`, `app/api/sms/templates/route.test.ts`, and `e2e/sms-history.spec.ts`.

Owner direction (4 December 2026) disables SMS interfaces and APIs. The notification policy and outbox schema below describe retained historical/implementation artifacts only; shipment status transitions do not enqueue events, SMS pages return not-found, and authenticated SMS APIs return 410. No provider or delivery worker is active. This direction supersedes the active-template and live-event UI requirements in this document.

## Notification policy

The central `customerNotifiableTransitions` allowlist in `lib/transport/service.ts` contains the eight actual operational transitions:

| From | To | Rationale |
| --- | --- | --- |
| `RECEIVED_IN_DUBAI` | `LOADED_ON_VESSEL` | Vehicle begins its vessel leg. |
| `LOADED_ON_VESSEL` | `AT_SEA` | Voyage departs Dubai. |
| `AT_SEA` | `UNLOADED_AT_LENGEH` | Arrival and unloading at Bandar Lengeh. |
| `UNLOADED_AT_LENGEH` | `WAITING_FOR_CARRIER` | Vehicle is ready for onward transport. |
| `WAITING_FOR_CARRIER` | `IN_TRANSIT_TO_DESTINATION` | Carrier departs for destination. |
| `IN_TRANSIT_TO_DESTINATION` | `ARRIVED_BEHIND_FENCE` | Vehicle arrives at destination. |
| `ARRIVED_BEHIND_FENCE` | `IN_CLEARANCE` | Company-managed clearance begins. |
| `IN_CLEARANCE` | `CLEARED` | Company-managed clearance completes. |

This follows PRD's rule to notify on customer-relevant operational status changes and its explicit company-clearance statuses. Initial case creation has no `fromStatus` transition and is excluded. Same-status requests fail transition validation. ETA, parking, customer reassignment, and other non-status edits do not use the transition service and produce no SMS event. A transition outside the allowlist records status history only.

## Data model and lifecycle

`SmsTemplate` stores per-event template versions, inactive by default. Only an explicit ADMIN activation action validates and activates an existing version; activation atomically deactivates the previous active version of that event type. A database partial unique index enforces at most one active template per event type. Creating/editing content creates a new immutable version; old versions are retained.

`SmsEvent` snapshots one shipment case and its single vehicle, optional customer, transition history, recipient phone, rendered text, template version, state, reason, and idempotency key. `SmsAttempt` is reserved for future provider work. Phase 8 creates no attempts and stores no provider credentials.

On an allowlisted real transition, the existing `transitionInTransaction` service updates the case, writes its authoritative `ShipmentStatusHistory`, resolves the active relationship, and inserts the event within the caller's Prisma transaction. Rollback removes all writes. Unique `(statusHistoryId, eventType)` and idempotency-key indexes enforce duplicate protection; row locking serializes concurrent status changes.

If no active template exists, create `SKIPPED` with `skipReason=NO_ACTIVE_TEMPLATE`, no rendered body, and no pending delivery. Invalid legacy templates, including literal internal English status enum values, are skipped as `INVALID_TEMPLATE`; no such text is sent. Later template activation never regenerates that event. Missing active customer is `NO_ACTIVE_CUSTOMER`; invalid mobile is `INVALID_MOBILE_NUMBER`. Valid recipient plus active template produces `PENDING`. `PENDING` means queued in PostgreSQL, not sent or delivered. `SENT` requires confirmed provider acceptance and is never set in this phase.

## Recipient and templates

Resolve the current unended `VehicleCustomerRelationship` for the case's one vehicle at transition time and normalize/validate the customer's phone using existing customer rules. `shipmentStatus` is converted through the centralized Persian status-label map before interpolation. Recipient phone and rendered message are historical snapshots and do not change after customer edits or reassignment. Migration may localize only queued events containing literal internal status codes; sent/skipped/failed snapshots are immutable. Supported variables are `customerName`, `vehicleIdentifier`, `shipmentStatus`, and `eventDate`; unknown/malformed placeholders and literal internal status codes are rejected. Customer and vehicle text has angle brackets removed before substitution.

No product-approved Persian SMS wording was supplied. The UI and APIs do not seed or activate guessed wording. An ADMIN may create a test/proposed template and must explicitly activate a validated version after approval. Test-only English content is used only by isolated E2E data.

## Access and APIs

Authenticated ADMIN and EMPLOYEE staff may read events and templates under existing all-staff record visibility. Only ADMIN may create a template version or activate/deactivate a version. Event APIs provide server-side pagination, VIN/customer search, type/status filtering, and detail history. No public route, send endpoint, provider call, worker, retry loop, or attempt is implemented. The RTL staff UI explicitly labels `PENDING` as queued and not sent.

## Future provider integration

Future work may claim PENDING rows in a short transaction using `FOR UPDATE SKIP LOCKED` with a lease/worker identity. It should record a provider attempt before calling, derive an idempotency token from the SMS event ID, persist provider acceptance/message ID before updating delivery state, and use bounded retries/backoff with explicit handling of uncertain outcomes. Verified callbacks may update delivery status after event correlation. Secrets belong in deployment secret management/environment injection, never outbox rows. Lease, retry, callback, and acceptance-vs-delivery semantics require a separate approved design.

## Verification plan and limitations

`e2e/sms-history.spec.ts` creates uniquely tagged customer, vehicle, case, and templates via authenticated APIs; tests transition, repeat/concurrent same-status calls, recipient/message/version snapshots, reassignment, missing customer/template, transaction rollback, no attempts, and SMS history; then deletes only captured fixture IDs in dependency order. Unit coverage checks allowlist, template variable validation, and ADMIN write restrictions. Tests are intentionally not executed in this phase-finalization task.

Remaining runtime checks: apply migration, regenerate Prisma client, run focused Vitest and E2E suites against isolated PostgreSQL, inspect generated schema/client compatibility, and verify cleanup under both success and failure paths. Provider integration, actual delivery, retry handling, and runtime deployment remain out of scope. Product Persian SMS wording still requires approval.
