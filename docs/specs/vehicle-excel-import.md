# Vehicle Excel Import Specification

Status: Approved owner direction, 6 December 2026. The incremental Part migration is approved for the configured Liara PostgreSQL database.

## Workbook and preview

`manifest_ramesh14_shamsi.xlsx` is the canonical source. Read only `فهرست خودروها`; ignore other worksheets. The worksheet has 11 columns in the existing source order. Keep the preview read-only and show the source values in those columns, including blanks. For the chassis cell, use its Excel-displayed text so display formats such as `000000` retain leading zeroes.

Require an explicit ISO 4217 three-letter currency and vessel name before upload. Offer IRR, USD, EUR, and AED; never infer a currency, set a default, or convert costs. Part remains optional and follows its existing positive-integer rules. OPEN DECISION: whether the application should support additional currencies.

## Chassis extraction and duplicate handling

Treat chassis numbers as strings. Do not trim, uppercase, normalize, or validate their length, format, or character type. Extract the final six characters from the Excel-displayed chassis text; retain the entire text when it has fewer than six characters. Preserve letters, case, punctuation, whitespace, and leading zeroes. An empty chassis cell is the empty string. Completely empty worksheet rows remain ignored.

The only business validation applied to worksheet rows is exact, case-sensitive duplicate detection within the current import batch, using the extracted chassis string. Import the first occurrence and automatically skip subsequent occurrences. Report skipped rows separately. Do not query or reject matching values from previous batches; chassis values are non-unique across the database. A duplicate row is not an invalid row.

Technical checks remain for reading an XLSX, enforcing file and row limits, validating workbook structure, and preventing database failures. Invalid optional worksheet values do not require manual correction or invalidate a chassis row; retain them in the source preview and omit values that cannot be represented in typed operational fields. Unexpected database failures use the existing transactional rollback and recovery behavior.

## Customer identification and persistence

When customer name and phone are both present, reuse a customer only when both normalized values match; otherwise create the customer. When phone is absent and name is present, reuse a normalized-name match or create a customer without a phone. Reuse a customer created earlier in the same batch for matching rows. If a usable name is absent, import without assigning a customer. No employee selection or conflict resolution is required. Name normalization trims whitespace, applies Unicode NFKC, collapses repeated whitespace, and compares case-insensitively; phone digits are normalized to ASCII and comparison ignores formatting punctuation.

Confirmation uses the authenticated uploader, preview token, and atomic batch claim. Each importable row is persisted idempotently in a transaction containing the vehicle, automatic customer relationship when identifiable, open shipment case and initial history, vessel shipment association, costs, and imported row outcome. Create the batch vessel only when at least one first-occurrence row is importable. Different batches may create distinct shipments with the same vessel name and may import the same chassis value. Committed rows are never repeated. Final imported, skipped, and failed counts come from persisted row outcomes. No success response appears until persistence is complete. Confirmation may return an in-progress state while work is active; the client disables repeat submission and polls until completion or recovery.

## UI, history, and APIs

- Currency and vessel name are required before upload; part is optional. Keep the canonical 11 source columns unchanged.
- Preview and history show vessel name and the linked shipment's current part; an absent part displays «تعیین نشده».
- Preview shows importable and duplicate-skipped counts. Do not present chassis length, format, or character errors, and do not classify rows as invalid for those reasons.
- Confirmation reports imported, skipped, and failed totals and refreshes vehicle data and import history. Errors are clear and Persian.
- `POST /api/vehicles/import/preview` accepts an authenticated XLSX and explicit currency, parses it without database writes, and returns source data and row outcomes. A short-lived preview token identifies pending confirmation but is not an import record.
- `POST /api/vehicles/import/confirm` accepts the same XLSX, metadata, `{batchId}`, and the HttpOnly preview token. It reparses the workbook and creates the batch and row snapshot atomically only on explicit confirmation, then returns persisted completion counts or an explicit in-progress response. Repeating confirmation for the same batch ID is idempotent.
- History reports persisted imported, skipped, and failed totals and per-row outcomes. Existing historical classifications remain readable.
- Do not trust client preview values during confirmation or retain raw workbooks.

## Database compatibility

Vehicle and import-row chassis columns must store arbitrary-length text. Remove the vehicle chassis-format check constraint. Do not add a uniqueness constraint on chassis values. Apply these changes through a separate incremental transactional SQL migration on Liara; preserve all existing rows, keys, and relationships.

## Acceptance and regression coverage

Cover canonical worksheet/header order and ignored sheets; the examples in the owner request, including short, long, alphabetic, mixed, leading-zero, and blank values; Excel display formatting; exact case-sensitive first-occurrence duplicate handling; duplicate chassis values imported in separate batches; no invalid classification for chassis formatting; all-column read-only preview; verify file selection, preview, metadata edits, cancel, and close produce zero database writes and no history; currency and vessel setup requirements; customer matching/reuse; optional malformed values; part parsing; complete vehicle/customer/case/history/vessel/cost associations; transaction rollback and recovery; retry idempotency; persisted imported/skipped/failed totals; duplicate confirmation prevention; and Persian loading/success/error states.

Run the full automated suite, TypeScript validation, ESLint, production build, and Liara PostgreSQL verification using identified temporary fixtures that are removed after verification. Relevant tests include `lib/vehicles/excel.test.ts`, `lib/vehicles/validation.test.ts`, `lib/vehicles/import.pg.test.ts`, `components/vehicles/vehicle-import.test.tsx`, and `e2e/vehicle-import.spec.ts`.
