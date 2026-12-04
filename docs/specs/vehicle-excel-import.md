# Vehicle Excel Import Specification

Status: Approved implementation; automated checks in progress. Database migration is prepared but not applied.

Issue: No GitHub Issue ID was supplied. This specification records the requested phase scope as its authority.

## Approved workbook format

The inspected workbook has three sheets: Persian vehicle list, English vehicle list, and shipment details. Import reads only the Persian vehicle sheet; the other sheets are ignored. Vessel name comes from the import form. All 11 Persian columns are mapped in order: row number (source metadata), vehicle name (model), chassis, phone, customer, year, color, Jalali port-entry date, recovery cost, destination, shipping cost. Chassis suffix, vehicle name, customer name, and vessel name are required. Year, phone, dates, color, destination, and costs may be blank.

Import begins with vessel name and workbook upload, followed by row preview and confirmation. Each confirmed manifest creates one vessel shipment, customers as resolved below, one vehicle per row, and one open shipment case per vehicle. No estimated arrival date is required. Create costs only for unambiguous supplied values and require an employee-selected currency for the import.

New intake stores exactly six numeric chassis digits, normalizing Persian and Arabic numerals to ASCII. Suffixes are non-unique. Exact repeated chassis rows and previously imported exact chassis values are definite duplicates and are skipped. A matching six-digit suffix with different or unavailable full-chassis context is a collision, not a duplicate vehicle; the row shows the matched vehicle context and requires explicit employee confirmation before it can be created. A same-file row with a different full chassis but the same suffix is also a collision requiring confirmation.

## Template and parsing

The server generates the canonical workbook using ExcelJS. Import accepts `.xlsx` only, up to `VEHICLE_IMPORT_MAX_BYTES` (default 5 MiB) and `VEHICLE_IMPORT_MAX_ROWS` (default 500 data rows). The Persian vehicle worksheet must be present; all other worksheets are ignored. Malformed headers, incorrect column count, empty files, and row-limit violations reject preview before a batch is created.

Empty data rows are ignored. Whitespace is trimmed and Unicode compatibility forms are normalized. Optional blank attributes are stored as null. Suffixes are retained as strings and validated using `vehicleInputSchema`; they are never silently repaired. Formula, rich text, hyperlink, and other unsupported cell values make their row invalid. The parser does not evaluate formulas. Extra cells in an individual data row make that row invalid.

## Validation and row outcomes

Normalize Persian/Arabic numerals and store only the last six chassis digits. Suffixes are non-unique. A suffix collision warns and requires employee confirmation using vehicle context. Normalize phone numbers for matching. Rows with the same customer name and no phone must be resolved together: staff selects a matching existing customer or explicitly chooses to create one new customer for that name group. Ambiguous customer matches require employee resolution and must never merge silently. Repeated uploads are checked in preview using full-chassis provenance when available and suffix/context otherwise; staff can skip a definite duplicate or explicitly create a valid suffix collision. Missing year and phone are allowed. Blank costs are allowed. Ambiguous financial values (including slash-separated values such as `200/500`) block the row until corrected or explicitly left blank; never infer an amount. Currency is explicitly selected for imported costs and is never inferred.

Preview creates an auditable batch and row snapshots, but no Vehicle records. Invalid rows remain visible with field-level Persian errors. Employees may correct recovery and shipping amounts in the preview; confirmation revalidates those edits and persists the corrected values in the batch snapshot before import. Blank costs remain absent. A supplied cost is independent of the optional port-entry date; imported cost lines use a unique key derived from import row and cost column to prevent retry duplicates. On confirmation, valid rows are imported and invalid rows are skipped and finalized as `REJECTED`; every input row receives an outcome. A row-level unique-constraint conflict is recorded as rejected and processing continues. Unexpected database or infrastructure failures stop processing, leave the batch `PROCESSING` with uncommitted rows pending, and allow recovery after the ten-minute processing lease expires.

## Confirmation and transaction policy

A cryptographically random token is set in an HttpOnly, confirmation-path cookie; only its SHA-256 digest is stored. Confirmation is bound to the authenticated uploader, batch, and token. An atomic conditional update claims a `PREVIEWED` batch; active `PROCESSING` batches reject duplicate workers. A `PROCESSING` lease older than ten minutes can be reclaimed to resume pending rows after interruption. If the cookie expired, the authenticated uploader may resume only a stale `PROCESSING` batch; an unconfirmed `PREVIEWED` batch still requires its token.

Transaction boundaries are per row: one Prisma transaction creates a Vehicle and marks its ImportRow `IMPORTED` atomically. A unique-constraint conflict aborts only that row transaction; its ImportRow is then marked rejected separately. Other rows continue. Finalization uses one short transaction to reject invalid rows, calculate totals, and mark the batch `COMPLETED`. Unexpected failures do not finalize the batch. Stored row outcomes and vehicle creation are atomic, so committed rows are not retried as pending. A very long row operation exceeding the lease remains an operational edge case; lease fencing would further harden it.

The batch preserves every row, original Excel row number, parsed data, errors, and outcome. Raw workbooks are not retained. No customer notification is triggered by vehicle import.

## API contracts

- `GET /api/vehicles/import/template`: authenticated XLSX download.
- `POST /api/vehicles/import/preview`: authenticated multipart `file` and vessel name; responds with batch ID, duplicate/customer match candidates, per-row parsed fields/errors/classification, and valid/invalid totals. The preview token is placed only in an HttpOnly cookie.
- `POST /api/vehicles/import/confirm`: authenticated JSON `{batchId}` plus the matching HttpOnly cookie; responds with imported/rejected counts, current processing state, or the stored idempotent receipt.
- `GET /api/vehicles/import/history`: authenticated list of recent batches.
- `GET /api/vehicles/import/history/[id]`: authenticated batch and row outcomes.

Invalid files/workbooks and malformed confirmation input return HTTP 400; oversized uploads return 413; unauthenticated requests return 401. A confirmation batch not found for the current uploader returns 404. Unexpected persistence or infrastructure failures return HTTP 500 with a generic Persian message, preserving the distinction between invalid input and a recoverable system failure.

## Acceptance scenarios and test map

1. Template has the exact six Persian headers, a separate Persian instruction sheet, and text-formatted suffix examples. See `lib/vehicles/excel.test.ts`.
2. The parser accepts the generated two-sheet template after removing its sample row; rejects malformed sheet/header structure; classifies invalid suffixes and unsupported cell values per row. See `lib/vehicles/excel.test.ts`.
3. Leading zeroes and Persian/Arabic numerals are preserved/normalized; optional fields may be blank; repeated suffixes remain valid. See `lib/vehicles/validation.test.ts` and `lib/vehicles/excel.test.ts`.
4. Mixed valid and invalid rows preview without vehicle writes; confirmation imports valid rows, records rejected outcomes for invalid rows, skips exact duplicates, and imports suffix collisions only when explicitly confirmed. See `lib/vehicles/excel-confirm.test.ts` and `components/vehicles/vehicle-import.test.tsx`.
5. A unique-constraint conflict rejects only that row; an unexpected write failure leaves the batch resumable without finalization. See `lib/vehicles/excel-confirm.test.ts`.
6. A second or concurrent confirmation cannot import a batch twice. See `lib/vehicles/excel-confirm.test.ts`.
7. Staff can download the canonical workbook, upload, preview, confirm, and inspect the receipt/history. See `e2e/vehicle-import.spec.ts`.
8. Invalid workbook/token input remains a client error while unexpected preview/confirmation persistence failures return server errors. See `app/api/vehicles/import/preview/route.test.ts` and `app/api/vehicles/import/confirm/route.test.ts`.
9. Confirming a valid manifest atomically creates/resumes customer, vehicle, shipment-case, vessel-shipment, and assignment records in bounded transactions; no duplicate creation on retry.
10. Persian/English source headers, missing optional values, suffix collisions, exact repeat-upload duplicates, ambiguous costs, and explicit currency are covered by parser/service tests.

## Security constraints and operational limits

Authenticate all routes; trust no client row data on confirmation. Enforce byte and row limits, reject unknown workbook structure, restrict importable fields to the six documented columns, avoid raw workbook storage, and use atomic batch/row claims. ExcelJS 4.4.0 is locked in the package manifest and lockfile. Hosting must set request-body limits consistent with the configured file limit.

The client has no explicit cancellation operation for abandoned previews. The cookie expires after 30 minutes, and database retention for unconfirmed batches remains an OPEN DECISION. Production retention requirements also remain an OPEN DECISION. Observe processing duration and consider a fenced worker token before production.
