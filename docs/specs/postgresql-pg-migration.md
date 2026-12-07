# PostgreSQL driver migration

## Approved scope

Replace Prisma at runtime with the `pg` package and use the Liara platform PostgreSQL connection from `DB_URI`. All database work remains server-only. `Pool` is process-shared, every checked-out client is released, statements bind values as parameters, and multi-statement writes use one checked-out client with `BEGIN`, `COMMIT`, and `ROLLBACK`.

Preserve existing business rules, identifiers, history, precision, authorization, API contracts, and UI. Use Liara only for explicitly authorized schema checks and integration tests with identifiable temporary rows. Do not connect to or change the Supabase source database, transfer existing data, reset Liara, or rerun the initial schema migration. Keep previous migration history until the standalone SQL schema is verified.

## Acceptance criteria

1. Application runtime has no Prisma client, adapter, generated client, imports, or scripts.
2. Application database reads and writes use parameterized PostgreSQL statements through the shared pool; transactions release their client on both success and failure.
3. `database/migrations/001_initial_schema.sql` initializes an empty compatible PostgreSQL database in one transaction and contains the complete schema represented by the last repository migration/schema.
4. A separate documented data transfer procedure preserves primary keys, foreign keys, tracking tokens, monetary values, and history without moving existing records into the initial schema file.
5. `DB_URI` is the only database connection variable used by the application and is absent from client bundles, logs, and version control.
6. TypeScript, ESLint, regression tests, and production build pass; database-dependent behavior is verified against Liara using temporary rows that are removed after each test.

## Open decisions and verification limits

- Supabase is out of scope: no source connection or data transfer is authorized.
- **OPEN DECISION:** Initial cost categories and clearance step definitions are not seeded by the existing schema/migrations. Confirm whether these are intentionally configured after deployment or should be canonical seed rows.
- Liara connection and schema were checked read-only. Live Liara reads covered authentication/employee lookup, customer and vehicle search, transport cases/voyages/carriers/trips, clearance lists, cost categories, finance aggregates/exports, dashboard and report query variants, tracking links, tracking pages, import history, and vessel lists. Temporary Liara fixtures exercised Excel import confirmation, customer updates and ownership transfer, vehicle details/update/search, tracking, case status/ETA/parking history, handover, closure, reopening, vessel status milestones, carrier-trip create/update/departure/arrival, invalid-transition rollback, concurrent vessel status updates, and confirmed cleanup.
- **OPEN DECISION:** Finance write integration could not be run because the Liara database contains no cost categories. Do not add guessed categories; the cost-category seed remains unapproved. Clearance definitions are also empty as specified in `clearance-management.md`, so clearance-process writes and final completion were not live-tested.
- Liara live checks exercised employee list/create/read/update/deactivation through authenticated API handlers, temporary session creation, ADMIN authorization, revocation, and cleanup. Authenticated admin deletion of unreferenced temporary customers and vehicles, including audit-row creation, was also verified and cleaned up. Password login itself was not re-run in this final verification pass; the existing active ADMIN account row was confirmed and the previously completed login check remains the available evidence. No admin credentials were printed or changed.
- Cost create/update/payment writes remain unverified because Liara has no cost categories and their seed values are unapproved. Clearance process creation/step completion remains unverified because no clearance definitions exist and their initial checklist is explicitly open. The authenticated Excel file export endpoint was not exercised against Liara; finance export queries and report query variants were.

## Relevant existing specifications

- `business-rules.md`
- `transport-batch-transactions.md`
- `vehicle-cost-ledger.md`
- `vehicle-excel-import.md`
- `tracking-links.md`
- `shipment-case-grouping.md`

## Vessel shipment part migration

`database/migrations/002_vessel_shipment_parts.sql` is an incremental Liara-compatible migration. It adds a nullable positive `BIGINT` part number to `vessel_shipments`, indexes vessel name and part number, and creates append-only part-change history. Apply this migration once to the configured Liara database; never modify or rerun `001_initial_schema.sql`. Verify existing row counts and representative relationships before and after application, then use temporary identified fixtures for write/read verification and clean them up.

## Chassis text migration

`database/migrations/003_vehicle_chassis_text.sql` widens vehicle and import-row chassis values to `TEXT` and drops the historical VIN-format check. Apply it transactionally to Liara once; do not alter or rerun the initial schema migration. Chassis values remain non-unique. Record table counts before and after, then verify long, short, mixed-character, blank, and repeated-across-batches values with identified temporary import fixtures and remove those fixtures after verification.

Liara verification completed 2026-12-06: migration 003 changed both columns to `TEXT` and removed `vehicles_identifier_format`; `vehicles` remained at 56 rows and `vehicle_import_rows` at 423 rows. A temporary integration fixture ran through `parseWorkbook`, preview persistence, and import confirmation twice. Each batch imported six distinct extracted values and skipped only its repeated in-batch value; the second batch imported the same chassis values successfully. The fixture exercised short values (`AB12`), values longer than 17 characters, letters and mixed suffixes, leading zeroes (`001234`), and exact duplicates. All temporary fixture rows and associated shipment records were removed. No non-duplicate invalid classifications were recorded.

Liara verification completed 2026-12-07: a temporary customer with three vehicle cases verified selective status update, same-status retry as a history-free no-op, preservation of the unselected case, rejection when a selected vehicle belonged to another customer, and exact token-scoped chassis values including empty text, mixed characters, and leading zeroes. The fixture test passed and its `finally` cleanup removed only its generated rows; existing production records were not modified or deleted.
