# Operational Dashboard and Reporting

## Metrics and data rules

- Vehicle totals count `Vehicle` rows. Operational totals count `ShipmentCase` rows independently; a vehicle may have multiple shipment cases.
- The dashboard status distribution groups current `ShipmentCase.status` for open cases. It never counts status-history rows as current shipments.
- Recently closed cases use `ShipmentCase.closedAt` over the preceding 30 days.
- Arrival attention uses the current stage active voyage ETA/arrival for AT_SEA, or active carrier trip ETA/arrival for IN_TRANSIT_TO_DESTINATION; case ETA is fallback only when the active assignment has no ETA. Removed assignments are excluded. overdueCount is global across matching cases; displayed rows are cursor paginated. Null ETAs are excluded. Missing actual arrival is labeled “Arrival not confirmed after ETA” and does not establish that the vehicle has not arrived.
- Stage duration uses valid, chronologically ordered `ShipmentStatusHistory` transitions. Invalid or missing transitions are omitted. Ongoing duration uses evaluation time only when the current status matches the final recorded transition. Averages and medians require five valid samples for each stage and completed/ongoing group.
- Waiting for carrier, behind-fence, and company-clearance alerts use 3, 7, and 14 day thresholds. Company-clearance duration starts at `ClearanceProcess.startedAt`. Customer-managed clearance is not reported as an incomplete company process.
- Sea and land reports count only assignments with `removedAt IS NULL` and show persisted milestones only. Missing destinations remain unmatched by destination filters.
- Query pages are limited to 100 records; UI requests 25. Stage summaries and delay alerts scan in bounded batches. Delay pagination is over alert rows, counts only emitted alerts, and retains only the requested page.

## API

`GET /api/reports` accepts `report` (`overview`, `delays`, `stages`, `sea`, `land`, or `clearance`), `from`, `to`, `windowDays`, `status`, `lifecycle`, `destination`, `customerId`, `carrierId`, `voyageId`, `page`, `pageSize`, `cursor`, and `stageCursor`. Access requires an authenticated ADMIN or EMPLOYEE session. Date intervals and stage windows cannot exceed 365 days; the default stage window is 30 days. Overdue overview candidates and stage details paginate by case ID.

Date filters use status-history `occurredAt` for delays/stages, voyage departure/arrival milestones for sea reports, trip departure/arrival milestones for land reports, and clearance process `startedAt` for clearance reports. Sea/land milestone filtering checks recorded actual departure/arrival first and planned departure when neither actual milestone exists. Overview is current-state and rejects date filters.

## Manual verification

1. Sign in as EMPLOYEE and open `/` and `/reports`; verify Persian RTL layout and that the overview metrics load.
2. Sign out and request `/api/reports`; verify HTTP 401. Sign in as ADMIN and repeat; verify HTTP 200.
3. Compare case totals and vehicle totals against their respective tables. Confirm status groups reconcile to open-case total.
4. Create or identify cases with null ETA, overdue ETA without arrival confirmation, and actual arrival on the applicable voyage/trip. Confirm null ETA is absent, overdue missing confirmation has the specified label, and unrelated transport assignments do not satisfy arrival.
5. Inspect sea and land reports after an assignment is removed; confirm the removed assignment is excluded.
6. Compare company and customer clearance cases, required step counts, and 14-day alert behavior.
7. Exercise each filter in the report browser and API. Confirm unsupported combinations, a 366-day window, an interval beyond 365 days, and page size 101 return HTTP 400.
8. Review stage analysis at 30 days and at 365 days. Confirm invalid histories are omitted, fewer than five samples have no summary statistics, and pagination is exposed.
9. Review delay pagination with a case that produces no alert and a case with multiple emitted alert rows. Confirm zero-alert cases do not affect `pagination.total`, each distinct alert row is counted, and pages have no duplicates or omissions.

## Limitations

- Customer filtering reflects only the currently active customer relationship because `ShipmentCase` has no customer field.
- Stage summaries scan cases in pages of at most 100 and currently load each case history through the requested end time. Long histories and large datasets can use substantial database/network memory; query plans and representative scale remain unverified.
- The existing model has a single case-level ETA plus voyage/trip ETAs; ETA selection follows the active assignment associated with the current stage.
- Existing records do not contain an explicit parking-location destination relation on cases; destination filtering uses persisted voyage/carrier destination values.
- Stage history is still fetched as a relation for each page of cases. A single case with a very large history can return a large result; this is the remaining per-case memory limit.
- Finance reports and CSV/Excel exports are excluded.
