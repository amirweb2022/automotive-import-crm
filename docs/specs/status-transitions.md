# Statuses and Transitions

This specification follows the accepted boundaries in [ADR-P0-01](../decisions/ADR-P0-01-domain-boundaries.md) and the shipment-case model in [ADR-P7-01](../decisions/ADR-P7-01-single-vehicle-shipment-cases.md). ShipmentCase status is separate from case lifecycle, physical location, assignment, ETA, and vehicle status.

## Canonical status catalog

The application uses this ordered catalog for new updates, status choices, progress displays, and validation:

1. `RECEIVED_IN_DUBAI` — «دریافت‌شده در دبی»
2. `LOADED_ON_VESSEL` — «بارگیری روی شناور»
3. `AT_SEA` — «در مسیر دریایی»
4. `QUEUED_FOR_UNLOADING` — «در صف تخلیه از کشتی»
5. `UNLOADED_AT_LENGEH` — «تخلیه شده در بندر لنگه»
6. `READY_FOR_LOADING_AT_LENGEH` — «آماده بارگیری از بندر لنگه»
7. `IN_TRANSIT_TO_DESTINATION` — «در مسیر مقصد به مناطق آزاد»
8. `ARRIVED_BEHIND_FENCE` — «رسیده پشت فنس»
9. `IN_CLEARANCE` — «در حال ترخیص»
10. `CLEARED` — «ترخیص‌شده»

`WAITING_FOR_CARRIER` («در انتظار حمل زمینی») is retired. It remains a PostgreSQL enum member and a recognized display/filter value only for compatibility with existing cases and history. It is rejected as a new status update. The 7 December 2026 Liara census found 0 current cases and 0 history rows using this value; no records were changed.

## Operational behavior

- Authenticated staff may select any canonical status for an open case, including skipping statuses and moving backward. Individual and bulk updates append actor-attributed history. Clearance statuses retain their company-responsibility and process-completion guards; case lifecycle and active assignment integrity remain enforced.
- Vessel departure advances assigned open cases to `AT_SEA`. Vessel arrival at Bandar Lengeh advances them to `QUEUED_FOR_UNLOADING`. Staff records unloading by setting `UNLOADED_AT_LENGEH`.
- Staff may set `READY_FOR_LOADING_AT_LENGEH` after unloading. This status makes a case eligible for carrier-trip selection. Trip departure advances assigned cases to `IN_TRANSIT_TO_DESTINATION`; confirmed behind-fence arrival advances them to `ARRIVED_BEHIND_FENCE`.
- Legacy `WAITING_FOR_CARRIER` cases, if any are introduced or restored, remain visible and eligible for carrier assignment and departure. Their next automatic carrier transition is `IN_TRANSIT_TO_DESTINATION`. Staff cannot select the retired value as a target.
- Vehicle status history is append-only. Status updates do not close cases or create, remove, or rewrite transport assignments. Corrections retain actor, timestamp, and reason.
- SMS is disabled. Status changes do not enqueue notifications; historical SMS records remain retained.

## Supported workflow constraints

1. Voyage loading and departure are from Dubai toward Bandar Lengeh.
2. An authorized employee confirms vessel arrival and unloading; vessel arrival marks the queue milestone, while unloading is a separate status update.
3. A carrier trip may include multiple cases but has one common destination.
4. An employee confirms destination arrival behind the customs fence without manager approval.
5. Customer-clearance branch: document handover -> case lifecycle `Closed`.
6. Company-clearance branch: `In Clearance` -> `Cleared` -> document handover -> case lifecycle `Closed`.
7. Reassignment retains prior voyage/carrier assignment history and avoids conflicting active assignments.
8. Corrections must be traceable and must not silently rewrite event history.

## Acceptance coverage

- `lib/transport/status-transition.test.ts`: catalog order, retired target rejection, and update schema.
- `lib/vessels/service.test.ts` and `lib/transport/service.pg.test.ts`: vessel arrival, carrier selection/departure, bulk/individual updates, and history behavior.
- `components/transport/transport-details.test.tsx`, `components/customers/customer-bulk-status.test.tsx`, report/export tests, and tracking tests: presentation, filtering, public status visibility, and exported labels.

## Open decisions

- If a future Liara census finds open cases at `WAITING_FOR_CARRIER`, whether and when to map those cases to `READY_FOR_LOADING_AT_LENGEH` remains an `OPEN DECISION`. No automatic mapping is authorized.
- Port holds/staging status effect and release conditions remain an `OPEN DECISION`.
- Destination changes, cancellation, and optional/repeated route-leg status names and authorization remain `OPEN DECISION`.
