# Vehicle Excel Import Specification

Status: Implementation and blocker fixes present; verification pending. Phase 6 is not complete.

Issue: No GitHub Issue ID was supplied. This specification records the requested phase scope as its authority.

## Supported columns

The canonical `خودروها` worksheet has exactly six columns: VIN (required), manufacturer (required), model (required), model year (required), exterior color (optional), and notes (optional). It excludes customer references and database IDs. `راهنما` describes the format in Persian. VIN cells are text. The example row is illustrative and must be removed before upload.

## Template and parsing

The server generates `.xlsx` using ExcelJS. Import accepts `.xlsx` only, up to `VEHICLE_IMPORT_MAX_BYTES` (default 5 MiB) and `VEHICLE_IMPORT_MAX_ROWS` (default 500 data rows). The worksheet name, headers and number of columns must match the template. Empty rows are ignored. Whitespace is trimmed and Unicode compatibility forms are normalized. VIN is retained as a string and validated using `vehicleInputSchema`; it is never silently corrected. Formula, rich text, hyperlink, and other unsupported cell values are rejected. The parser does not evaluate formulas.

## Validation and duplicates

The canonical Zod schema is authoritative: VIN is 17 valid VIN characters; manufacturer/model are nonempty and at most 100 characters; model year is an integer from 1886 through next calendar year; exterior color is at most 60 characters; notes are at most 5000. Rows are `VALID`, `INVALID`, `DUPLICATE_IN_FILE`, or `DUPLICATE_IN_DATABASE`. Every well-formed occurrence of a repeated VIN is rejected. Existing database VINs are rejected at preview and rechecked at confirmation.

## Preview and partial import

Preview creates an auditable batch and row snapshots, but no Vehicle records. A cryptographically random token is set in an HttpOnly, confirmation-path cookie; only its SHA-256 digest is stored. Confirmation is bound to the authenticated uploader, batch, and token. An atomic conditional update claims a PREVIEWED batch; active PROCESSING batches reject duplicate workers. A PROCESSING lease older than ten minutes can be reclaimed to resume pending rows after interruption. If the cookie expired, the authenticated uploader may resume only a stale PROCESSING batch; an unconfirmed PREVIEWED batch still requires its token.

Transaction boundaries are intentionally per row: one Prisma transaction creates a Vehicle and marks its ImportRow IMPORTED atomically. A unique VIN conflict aborts only that row transaction; its ImportRow is then marked rejected in a separate transaction. Other row transactions continue. Finalization uses one short transaction to mark unresolved rows rejected, calculate totals, and mark the batch COMPLETED. There are no nested interactive transactions. Unexpected failures leave the batch PROCESSING with pending rows; a later confirmation after lease expiry resumes them. Stored row outcomes and vehicle creation are atomic, so a committed row is not retried as pending. A very long row operation exceeding the lease must be reviewed operationally; lease fencing would further harden this edge case.

Server validation and database uniqueness remain authoritative. Duplicate VINs within the workbook reject every occurrence; VINs already in PostgreSQL are rejected during preview, and concurrent unique-constraint conflicts are rejected during import. The batch preserves every row, original Excel row number, error, and outcome. Raw workbooks are not retained.

## API contracts

- `GET /api/vehicles/import/template`: authenticated XLSX download.
- `POST /api/vehicles/import/preview`: authenticated multipart `file`; responds with batch ID, per-row parsed fields/errors/classification and totals. The preview token is placed only in an HttpOnly cookie.
- `POST /api/vehicles/import/confirm`: authenticated JSON `{batchId}` plus the matching HttpOnly cookie; responds with imported/rejected counts, current processing state, or the stored idempotent receipt.
- `GET /api/vehicles/import/history`: authenticated list of recent batches.
- `GET /api/vehicles/import/history/[id]`: authenticated batch and row outcomes.

## Acceptance scenarios

1. Template has required Persian headers, a separate Persian instruction sheet, and VIN-as-text examples.
2. Missing/malformed headers, empty/oversized files, excess rows/columns, formulas, malformed VIN and unsupported cell types are rejected or classified per row.
3. Duplicate VINs in one file and VINs already stored in the database are classified distinctly.
4. Mixed valid and invalid rows produce a preview without vehicle writes; confirmation imports only eligible rows and retains an outcome for each row.
5. A second or concurrent confirmation cannot import a batch twice; concurrent existing VIN inserts are reported as rejected rows.
6. Unauthenticated template, preview, confirm and history requests return 401.
7. Staff can download, upload, filter and inspect a Persian RTL preview, confirm the displayed eligible count, and view a receipt/history.

## Security constraints

Authenticate all routes; trust no client row data on confirmation. Enforce byte and row limits, reject formulas and unknown worksheet structure, restrict importable fields to the six documented columns, avoid raw workbook storage, and use uniqueness constraints plus an atomic conditional batch claim and row claim. Exported report formula escaping is not applicable because no spreadsheet report export is implemented.

## Known limitations and OPEN DECISIONS

- ExcelJS 4.4.0 is present in `package.json`, `package-lock.json`, and the current `node_modules`; deployments must install from the lockfile.
- Configured byte/row limits currently use process environment variables; hosting must set matching request-body limits.
- The client currently has no explicit cancellation operation for abandoned previews. The cookie expires after 30 minutes, and database retention for unconfirmed batches remains an OPEN DECISION.
- A processing lease is reclaimed after ten minutes. Row claims inside each row transaction prevent two workers from creating the same ImportRow; observe batch processing duration and consider a fenced worker token before production.
- No GitHub Issue ID was provided, and production retention requirements remain an OPEN DECISION.
- Tests were added but not executed per request. Prisma client generation and all runtime verification remain pending.
