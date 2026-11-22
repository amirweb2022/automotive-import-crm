# Financial Reporting and Exports

Status: Phase 10 implementation added; unauthenticated runtime smoke checks pass. Authenticated ledger and file-download verification is pending.

## Financial metric definitions

- Cost total is the sum of each matching `VehicleCost.amount` once, grouped by its stored currency.
- Payment total is the sum of persisted `CostPayment.amount` rows. The current ledger has no cancellation or invalidation field; payment rows accepted by `costService.payment` are valid and are not modified or deleted by reporting.
- Outstanding balance is cost total less its related payment total in that cost's currency. The service never converts currencies. Ledger validation prevents payments above the cost amount.
- A cost is unpaid when paid total is zero, paid when it equals cost amount, and partially paid otherwise. Multiple payment records are added with Prisma Decimal arithmetic. A cost with no payments has zero paid and full outstanding balance.
- Category totals group cost rows by category and currency before payment joins. Vehicle summaries group independently by vehicle and currency. No customer phone, national ID, or contact details are selected for reports/exports.

## Date and filter semantics

- `GET /api/reports/finance` cost rows, cost totals, categories, and vehicle summaries use `VehicleCost.incurredAt`; `from` is inclusive and `to` exclusive.
- Payment transaction totals returned by `GET /api/reports/finance/categories` use `CostPayment.paidAt` for their date range. Vehicle, VIN, active customer, category, and currency filters are applied through the related cost. If payment status is selected, eligibility is based on the related cost's complete persisted payment history.
- Date intervals must be positive and no longer than 365 days. Finance list endpoints use bounded 100-row database batches and pages of at most 100 rows; the UI requests 25.
- Customer filters use the currently active `VehicleCustomerRelationship` only.

## Exports

- `GET /api/reports/export?report=<report>&format=csv|xlsx` exports the selected operational report using the report API's Zod schema and service semantics. `report=shipments` exports paginated shipment cases. `GET /api/reports/export?scope=finance&format=csv|xlsx` exports filtered financial cost rows.
- Both formats include report metadata, UTC generation time, and serialized applied filters. CSV is UTF-8 with BOM, uses RFC-style quoting, and prefixes formula-leading text with an apostrophe. XLSX uses ExcelJS, Persian headers and RTL worksheet direction; VIN and exact decimal amounts are text cells so leading zeros and precision are retained.
- Exports walk the complete server-side result pages. More than 5,000 data rows returns `EXPORT_LIMIT_EXCEEDED`; results are never silently truncated. Operational exports allow ADMIN and EMPLOYEE after authentication. Finance reports/exports require ADMIN before any sensitive report query.

## Manual verification

1. Sign in as ADMIN and open `/reports/finance`; verify RTL Persian labels, loading/empty/error states, pagination, and separate currency totals.
2. Compare a cost with zero payments, one partial payment, and multiple payments against the vehicle cost ledger. Confirm exact decimal strings and that payment joins do not multiply cost totals.
3. Add a test payment only through the existing ledger flow; verify paid, partial, and unpaid categorization. Confirm payment rows remain unchanged by report reads.
4. Filter by vehicle, VIN, active customer, category, currency, payment status, and dates. Verify the cost date boundary against `VehicleCost.incurredAt` and payment transaction dates against `CostPayment.paidAt`.
5. Sign in as EMPLOYEE; confirm finance navigation is absent, `/reports/finance` redirects, and all three finance APIs plus finance exports return 403 without ledger reads. Confirm permitted operational reports/exports work.
6. Sign out and request report/export APIs; verify 401 responses.
7. Export each operational report and a finance report to CSV/XLSX. Check Persian text, CSV BOM/escaping, formula-leading values, timestamps, applied filters, VIN leading zeros, exact decimal text, and worksheet RTL.
8. Prepare a filtered result over 5,000 rows; verify the export returns a clear 400 row-limit error. Verify pages before/after the boundary are not silently exported as a partial file.

## Limits and remaining verification

- The schema has no cancelled/invalid payment state; if one is introduced, the payment validity rule and report filters must be revised together.
- Payment totals use `CostPayment.paidAt`; cost and balance snapshots use `VehicleCost.incurredAt` and all valid payments currently attached to each matching cost. This is a ledger snapshot, not an accounting-period balance.
- Authenticated ledger calculations, query plans, export row-limit scenarios, and successful Persian UI/file-download flows still require manual verification with a seeded ADMIN account. Automated tests were added but not executed.
