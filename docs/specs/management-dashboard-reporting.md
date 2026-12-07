# Management Dashboard and Operational Reporting — Draft

Status: Project-owner authorized for Phase 9 and Phase 10 implementation; runtime verification remains pending.

Workstream: P5-09 operational dashboard and P5-10 financial reporting and exports (PRD Phase 5).

Scope: PRD FR-10, ADMIN financial reporting, and filtered CSV/XLSX exports for operational and financial reports.

## Goals

- Replace the placeholder dashboard with authenticated, database-backed operational metrics and shipment distribution.
- Provide shipment, delay, bottleneck, transportation, and clearance reports with reusable validated server-side filters and bounded pagination.
- Preserve Phase 1–8 behavior and reuse the existing domain models, services, authorization, and UI conventions.

## Metric definitions and data sources

- Registered vehicles: count of `Vehicle` rows; vehicle count, not case count.
- Open/closed cases: count `ShipmentCase` by current `lifecycle`; case count. Do not infer from vehicle counts.
- Dashboard access: authenticated ADMIN and EMPLOYEE.
- Every case metric counts `ShipmentCase` rows independently. Every vehicle metric counts distinct `Vehicle` rows in its defined set; label each metric as cases or vehicles. Never assume one case per vehicle.
- Vehicles by operational status: count distinct vehicles represented by open cases with that current status; shipment distribution itself counts cases grouped by current status and never history rows.
- At sea, land transportation, behind customs fence, in clearance, and cleared: case metrics by current `ShipmentCase.status`/`lifecycle`, with separate distinct-vehicle totals where requested.
- Overdue open shipments: ETA-based attention uses the ETA associated with the relevant shipment stage, not an unrelated case or transport ETA. Match actual arrival only against the voyage or carrier trip applicable to that stage. Exclude null ETAs. If there is no matching arrival confirmation after ETA, label the case **"Arrival not confirmed after ETA"**. This describes missing confirmation and must not be presented as proof the vehicle has not arrived. Never infer arrival or synthesize timestamps.
- Recently completed: cases with `lifecycle=CLOSED` and `closedAt` in the preceding 30 days.
- Status distribution: current status grouped by open shipment cases; percentages use filtered case total as denominator. Zero denominator returns an empty distribution without division.
- Stage duration: order actual `ShipmentStatusHistory` transitions per case by `occurredAt`; duration for a status is from the transition into that status to the next transition. A terminal/ongoing current stage uses report evaluation time only when the current case status matches the last recorded transition. Missing or invalid transitions are omitted, never reconstructed. Completed and ongoing samples are labeled separately. The default analysis window is the preceding 30 days; requested windows may not exceed 365 days. Use bounded paginated queries and expose continuation; do not silently truncate results. Average/median are published only from valid recorded transition observations and only with at least 5 valid observations for that stage and sample type; otherwise label insufficient data.
- Costs and payments: aggregate `VehicleCost.amount` once per cost and valid related `CostPayment.amount` once per payment, grouped by currency. Outstanding is cost less valid payments using the established ledger validity rules; never join-expand cost totals and never combine currencies. Use Prisma Decimal and exact decimal strings.

## Filters and date semantics

Common filters: `from`, `to`, current `status`, `lifecycle`, `destination`, public customer identifier, public shipment-case identifier, plus relevant public carrier or voyage identifier; validate with Zod. Customer and shipment-case filters use searchable selectors showing a customer name/identifier or case identifier/vehicle identifier/chassis. Finance filters use public vehicle identifiers and retain chassis search. Internal database IDs are never requested from users. Jalali filter selections serialize as ISO Gregorian date-only `YYYY-MM-DD`. For timestamp fields, `from` is the start of that calendar day and `to` is the start of the following calendar day in `Asia/Tehran`; queries use inclusive lower and exclusive upper bounds. Date intervals are bounded to 365 days. Pagination is server-side with bounded page size and stable ordering. Stage-history analysis defaults to 30 days and allows requests up to 365 days, with bounded pagination and no silent truncation.

Date filters apply to the relevant event date for each report and must name the field in API/UI: shipment transition reports use `ShipmentStatusHistory.occurredAt`; case-creation reports use `ShipmentCase.createdAt`; transport reports use the selected planned/actual milestone; clearance reports use `ClearanceProcess.startedAt` or `completedAt`; finance cost reports use `VehicleCost.incurredAt`, payment reports use `CostPayment.paidAt`, and completed-case reports use `ShipmentCase.closedAt`. Dashboard overview current-state metrics filter by `ShipmentCase.createdAt` (registered vehicle counts by `Vehicle.createdAt`); recent completion retains its explicit `closedAt` 30-day window. Date-only selection boundaries use `Asia/Tehran`; requested intervals may not exceed 365 days.

Status distribution defaults to open cases; lifecycle filter may include closed cases.

Destination filters use persisted destination on applicable carrier trips or persisted voyage destination for voyage-level reports. Do not infer or fill missing case destinations; cases without persisted applicable destination do not match destination filters.

## Delay rules

- Arrival not confirmed after ETA: identify an ETA from the relevant shipment stage and compare only with actual arrival on the applicable voyage or carrier trip for that stage. Exclude null ETAs. If that applicable arrival is not recorded after ETA, report **"Arrival not confirmed after ETA"** without stating or implying the vehicle has not arrived. Ignore unrelated assignments and never fabricate dates.
- Ready for loading at Bandar Lengeh: current `READY_FOR_LOADING_AT_LENGEH` case duration from the matching recorded status transition; alert threshold is 3 days; if timestamp is absent, show duration unavailable and do not backfill from case creation. Retired `WAITING_FOR_CARRIER` records remain visible and filterable for compatibility.
- Behind fence: current `ARRIVED_BEHIND_FENCE` duration from matching recorded status transition; alert threshold is 7 days; same missing-data behavior.
- Clearance: use `ClearanceProcess.startedAt` to report actual company-clearance process duration; alert threshold is 14 days. If process/start timestamp is absent, show duration unavailable and do not backfill. These initial thresholds are specified constants; configurability is not in scope.
- Responsible employee is clearance assignee when present; for status delays use the actor of the matching transition only as the transition actor, not as an assumed current owner. Shipment detail links use existing detail routes.

## Transportation and clearance reports

- Sea report reads `SeaVoyage` and active `SeaVoyageVehicle` assignments (`removedAt IS NULL`); includes identifier, vessel, schedule/actual milestones, active distinct assigned vehicle count, and current shipment states.
- Land report reads `CarrierTrip`, `Carrier`, and active `CarrierTripVehicle` assignments (`removedAt IS NULL`); includes carrier identifier, plate, driver name, route, planned/actual milestones, count, and related current states.
- Clearance report reads shipment cases and `ClearanceProcess`/step progress. Report active/completed company processes and behind-fence cases separately. Required step counts derive from snapshotted `isRequired`; customer-managed clearance is represented as customer responsibility and is not labeled incomplete company clearance. Duration uses process timestamps; absent process has no fabricated duration.

## Temporary transport module deactivation

- Dashboard overview counts shipment cases directly and does not require active voyage or carrier-trip assignments. Its overdue arrival signal uses the case's recorded ETA while the case remains in a sea-transit or destination-transit status.
- Overview filters omit destination, voyage, and carrier filters because active ShipmentCases no longer require transport assignments. Historical transport reports and their filters/exports continue to read persisted voyages, trips, carriers, and assignments.
- Shipment detail and vehicle detail continue to display historical transport records without linking staff into disabled transport module pages.
- Acceptance checks: manually advanced cases appear in current status metrics and case-ETA alerts without transport assignments; sea/land reports and exports continue returning historical transport data.

## Authorization and exports

- All report pages and APIs require authentication. Dashboard and shipment, delay, bottleneck, transport, and clearance reports allow ADMIN and EMPLOYEE. Financial reports and exports require ADMIN.
- Exports apply identical validated filters and authorization, enforce a maximum of 5,000 data rows, include generation timestamp and applied-filter metadata, escape formula-leading CSV cells, use UTF-8 with BOM, and preserve VIN as text in Excel. Export no unnecessary customer PII.
- ExcelJS may be reused only if already installed; do not add dependencies without approval.

## UI and performance

- Adapt existing `/` dashboard; add `/reports` and report subroutes without duplicate dashboard pages. Persian labels, RTL, existing Vazirmatn/layout/components, responsive tables, accessible status text, loading/empty/error states, and links to existing shipment/vehicle detail routes.
- Use bounded Prisma queries and aggregate in the database where semantics permit. Do not load all status history for every dashboard request. Stage statistics use the specified bounded 30-day default/365-day maximum and must be retrieved with bounded pagination without silently truncating the result set.
- Public identifiers are unique database-enforced fields. Server-side counters allocate identifiers atomically to prevent duplicates under concurrent creates. The single-vehicle case migration includes a read-only census gate and aborts on unresolved grouped/orphaned/conflicting cases; production apply requires reconciliation and owner sign-off.

## Phase 10 financial metrics and filters

- Cost totals count each `VehicleCost.amount` once; payments count each persisted `CostPayment.amount` once. Payment validity follows `costService`: all persisted payment rows are valid and immutable; there is no cancellation/invalid state in the schema. Cost updates cannot reduce amount below payments.
- Outstanding is cost minus payments, grouped by the cost currency. Currency values are never converted or combined. Decimal strings are returned, with no JavaScript number arithmetic.
- A cost is UNPAID when paid is zero, PAID when paid equals cost, and PARTIALLY_PAID otherwise. Ledger validation disallows overpayment, so negative balances are not expected.
- Finance filters include vehicle ID, VIN, current customer relationship, category, currency, status, and date range. Cost list/category/vehicle summaries filter `VehicleCost.incurredAt`; payment totals use `CostPayment.paidAt`. Dates use inclusive `from` and exclusive `to`, capped at 365 days.
- Finance result rows are server paginated. Category and per-vehicle totals aggregate cost rows before payments to prevent join multiplication.
- ADMIN only; finance is a separate endpoint family and is not added to employee-accessible `/api/reports`.

## Exports

- `/api/reports/export` accepts the same operational report query and validated filters as `/api/reports`, plus `format=csv|xlsx`; the paginated shipment report is available as `report=shipments`. Finance export uses the finance query semantics and ADMIN authorization.
- All exports use the report service's filter semantics, include generation time and applied filters, cap data at 5,000 rows with a validation error above the cap, and do not export unnecessary personal information.
- Grouped shipment, delay, and clearance exports include every associated vehicle's chassis identifier. Voyage and carrier-trip exports report vehicle totals, not the number of shipment-case assignments.
- CSV is UTF-8 BOM, quotes fields correctly, and prefixes formula-leading cells. XLSX uses ExcelJS, VIN text formatting, exact monetary text cells, and RTL worksheets.

## Acceptance criteria and tests

1. Dashboard allows authenticated ADMIN and EMPLOYEE; metrics use real rows, distinguish case counts from distinct vehicle counts, label units, distinguish current state from history, and handle empty data.
2. Open/closed counts follow `ShipmentLifecycle`; current shipment distribution matches filtered table totals and percentages.
3. Date, status, lifecycle, destination, customer, carrier/voyage filters are Zod-validated with relevant-event-date semantics, a maximum 365-day interval, and bounded pagination.
4. ETA attention uses the relevant stage ETA and applicable voyage/trip actual arrival only; null ETAs and unrelated assignments are excluded. Missing confirmation is labeled "Arrival not confirmed after ETA" and is not proof that the vehicle has not arrived. Waiting-carrier, behind-fence, and clearance thresholds are 3, 7, and 14 days; missing timestamps show unavailable duration.
5. Stage analysis defaults to 30 days, allows at most 365 days, uses valid recorded transitions only, supports incomplete histories, separates completed/ongoing samples, uses bounded pagination without silent truncation, and returns statistics only with at least five valid observations per stage and sample type.
6. Transport excludes removed assignments and reports only persisted milestones.
7. Clearance distinguishes CUSTOMER from COMPANY and counts required completed/remaining steps only for company processes.
8. Finance totals are exact decimal strings grouped by currency, avoid join duplication, apply existing payment validity rules, and show unpaid/partial balances.
9. Dashboard/non-financial reports enforce authentication for ADMIN and EMPLOYEE; finance endpoints/exports require ADMIN.
10. CSV is UTF-8 with BOM and protected from spreadsheet formula injection; Excel stores VIN as text and preserves decimal precision; exports honor filters, metadata, and the 5,000-row limit.
11. RTL report UI provides loading, empty, and error states with accessible labels and detail links.
12. Unit, API, and authenticated E2E tests cover the acceptance criteria. Add tests before implementation (RED); tests are not run until permitted by the task instructions.

Relevant existing services include `lib/transport/service.ts` and `lib/clearance/service.ts`; reporting tests are added alongside the new reporting service and API.

## Implementation acceptance criteria

1. Dashboard metrics use live data; case metrics count cases independently and vehicle metrics count distinct vehicles. Label units and use current case status, never history rows.
2. Count OPEN/CLOSED cases by lifecycle; report operational categories, overdue open cases, and cases closed in the preceding 30 days. Exclude null ETA.
3. Shipment distribution groups current cases by status, handles empty data, and reconciles chart/table totals and percentages under identical filters.
4. Zod-validated filters cover relevant event date, current status, lifecycle, persisted destination, customer, and applicable carrier/voyage; never infer missing destination; pagination is bounded.
5. Delay report applies 3-day waiting-carrier, 7-day behind-fence, and 14-day company-clearance thresholds. Missing timestamps produce unavailable duration, never fabricated duration.
6. Stage time uses recorded transitions only, supports incomplete histories, separates completed/ongoing samples, and reports average/median only with at least five valid samples per stage/type.
7. Sea/land transport reports include existing voyage/trip attributes and exclude removed assignments.
8. Clearance reports distinguish CUSTOMER and COMPANY, report required step progress for company processes, and do not label customer-managed cases incomplete company clearance.
9. Authenticated ADMIN and EMPLOYEE can use dashboard and non-financial reports; unauthenticated requests are rejected.
10. RTL accessible UI includes loading, empty, and error states plus vehicle/shipment detail links.
11. Tests cover metrics/current-vs-history/lifecycle, filters, relevant ETA and arrival matching/null/missing confirmation, delay thresholds/missing milestones, stage windows/pagination/valid observations/statistics, removed assignments, clearance responsibility, authorization, and authenticated E2E.

**Documentation note:** P5-10 financial reporting and report exports are included in the authorized Phase 10 scope.

## Phase 9 correctness remediation

- Arrival exception rows are selected from bounded batches. `overdueCount` is the global number of matching exceptions; `overdue` is only the cursor page. ETA and actual arrival are read from the active assignment matching the current stage (voyage for `AT_SEA`, carrier trip for `IN_TRANSIT_TO_DESTINATION`), then the case ETA is used only when that stage assignment has no ETA. Removed assignments are excluded. Missing actual arrival means confirmation is absent, not that arrival did not happen.
- Dashboard overview accepts `from`/`to` and filters current-state records by their creation date; recent-completion metrics retain their explicit completion window.
- Stage window samples clip durations to the requested window. A transition with a recorded exit after the window remains completed; an ongoing sample requires no recorded exit and a current case status matching the last transition. Invalid/disconnected histories and missing transitions are omitted. Analysis reads cases in stable bounded pages; each case's history is currently returned as a relation, so a case with unusually many historical transitions can still produce a large query result.
- Delay report pagination is alert-row based. The service scans eligible cases in stable batches, counts only emitted alerts, and retains only the requested alert page. A case producing more than one alert remains represented by each distinct alert row.
- Voyage filter applies to overview, delay, stage, and sea reports; carrier filter applies to overview, delay, stage, and land reports. Destination is unsupported on clearance. Unsupported filter combinations return validation errors. Customer filtering uses the active customer relationship.
- The Persian RTL report browser exposes date instants, current status, lifecycle, destination, customer, carrier, and voyage filters. Unsupported report/filter combinations return validation errors.

**Open decisions remaining:** Customer filtering is limited to the currently active customer relationship because the shipment case has no direct customer field. The current payment schema has no cancelled/invalid state; all persisted payments are valid under existing service rules. Phase 9 and Phase 10 runtime verification remains pending.
