# Vehicle Cost Ledger Specification

Scope: PRD P5-01 through P5-03 and FR-08. The user-provided Phase 7 request supplies acceptance scope; no linked GitHub Issue or separately approved Phase 7 issue was present. Relevant tests: `lib/costs/service.test.ts` and `e2e/vehicle-costs.spec.ts`.

## Data model and precision

`CostCategory` can be deactivated without deleting historical references. `VehicleCost` records a vehicle line item, three-letter uppercase currency, exact `Decimal(20,4)` amount, incurred date, creator, and details. `CostPayment` records immutable positive payments in the parent's currency, actor, date, optional reference/notes, idempotency key scoped uniquely to the cost, and SHA-256 hash of canonical payment fields. `CostHistory` records actor-attributed creation/edits with before/after snapshots and required edit reason. Restrictive foreign keys preserve history.

Server-to-client props use explicit DTOs. The vehicle list and edit dialog receive only their declared vehicle fields and never receive cost/payment relations. Wherever financial values cross a server/client boundary, Prisma Decimal values are converted with `toString()` and retained as decimal strings; converting through JavaScript `number` is prohibited.

## Date input and timezone compatibility

Cost incurred and payment dates are date-only values. APIs use ISO Gregorian `YYYY-MM-DD`; staff select them in the shared Persian Jalali date picker. PostgreSQL stores them as `DATE`. Existing timestamps migrate to their `Asia/Tehran` calendar date. Payment idempotency replay compares canonical amount/date/reference/notes so existing keys remain usable after timestamp precision is removed.

Input monetary values are decimal strings. Arithmetic, comparison, aggregation, and display grouping avoid JavaScript floating point. `UNPAID`, `PARTIALLY_PAID`, and `PAID` derive from payment sums. Vehicle balances are grouped per currency. No exchange conversion or online payment processing exists.

## Editing, payment, and concurrency rules

Cost, payment, and category APIs require authentication. Category management is ADMIN-only; cost/payment operations are available to authenticated staff. New costs require an active category; a disabled current category remains valid when editing that historical cost. Cost edits require an audit reason and cannot reduce amount below recorded payments. Payments are immutable. Payment writes lock the parent cost row and run atomically; a composite database uniqueness constraint backs idempotency.

Cost registration may include an optional initial payment. The cost, its creation history, and the initial immutable payment are written atomically. When supplied, the initial payment uses the same validation, outstanding-balance guard, actor attribution, payload hash, and idempotency key behavior as later payments. Omitting it creates an unpaid cost.

For a payment operation, the client creates one key and retains it with the form data across network failures/timeouts. The server hashes canonical amount/date/reference/notes. Repeating the same key and identical payload returns the original payment; reusing it with different data returns 409. A new intentional operation gets a new key. Parent row locking serializes overpayment checks; uniqueness handles concurrent identical requests safely.

Currency values currently accept any three-letter uppercase code with up to four fractional places for every currency. Currency-specific minor units are not enforced pending approval.

## API contracts

- `GET/POST /api/vehicles/{id}/costs`: list derived balances/totals or create cost. Creation accepts an optional `creationIdempotencyKey` and optional nested `initialPayment`; an identical retry returns the existing cost with HTTP 200.
- `PATCH /api/costs/{id}`: edit supported cost fields; required `reason`.
- `GET /api/costs/{id}`: cost audit history.
- `GET/POST /api/costs/{id}/payments`: list/create immutable payments; POST requires `idempotencyKey`.
- `GET /api/cost-categories`: active categories for staff, all categories for ADMIN. ADMIN `POST` and `PATCH /api/cost-categories/{id}` maintain category records.
- `GET /api/vehicles/{id}/costs/export`: authenticated UTF-8 CSV with Persian column headers and payment-status labels; formula-leading cells are prefixed to prevent spreadsheet execution; decimals are exported as exact strings.

Bodies use Zod validation. Expected statuses: 401 unauthenticated, 403 forbidden category mutation, 400 invalid fields/business amount violation, 404 missing record, 409 conflicts.

## Monetary entry and dialog behavior

Cost creation, cost editing, and payment entry use the shared monetary input. It groups integer digits with commas during editing, preserves the entered Persian or English digit style, and accepts both grouped and ungrouped pastes. A period or Persian decimal separator is accepted for fractional input; fractions retain up to four digits. The input submits an ungrouped ASCII decimal string, preserving the API and database contract. Existing cost values are grouped when loaded into edit forms. Non-monetary numeric fields do not use this input.

After any successful data write from a create, edit, payment, assignment, or workflow dialog, close the dialog, reset its form or selection state, refresh the affected local or server-rendered data, and show a Persian success notification. Keep the dialog and entered values on validation, server, or network failure. Disable repeat submission while the request is pending. A successful server response remains success even if the subsequent data refresh fails.

## Acceptance scenarios

Create costs; edit with audit reason and preserve history; reject edits below paid total; record multiple partial payments then settle fully; verify exact arithmetic, independent currency totals, and derived statuses; reject concurrent overpayment; replay identical idempotency requests, reject changed payloads, and safely handle duplicate concurrent retries; preserve retry key after timeout; reject inactive category for new cost but display its historic costs; enforce staff authentication/admin boundary; verify CSV values and formula-injection protection; complete vehicle UI create/edit/payment/history E2E.
Create a cost with no payment and with an optional initial payment; reject an overpayment atomically; replay the same initial-payment key without duplicating the cost, history, or payment.

The monetary input accepts Persian/English digits and formatted/unformatted pastes, formats on each edit without losing the intended cursor location, groups existing edit values, and serializes canonical decimal strings. Regression tests verify successful modal close/reset/refresh/notification, failed submission value retention, and duplicate-submit prevention.

Vehicle list regression coverage verifies that the edit DTO contains no financial relations, and financial DTO coverage verifies exact string serialization for high precision Decimal values.

## Open decisions and limitations

- **OPEN DECISION:** final category names, currency allowlist, and currency-specific minor-unit/precision policy. Suggested categories were not seeded because final accounting structure is unapproved.
- **OPEN DECISION:** GitHub Issue identifier/link for P5-01 through P5-03.
- **OPEN DECISION:** whether payment correction/void is required later. Current payments cannot be changed/deleted and there is no void workflow.
- Decimal storage permits four fractional digits for all currencies until currency-specific precision is approved.
- Runtime/type integration checks, tests, migration application, and Prisma generation are pending. Phase 7 must not be marked complete until these are verified.
