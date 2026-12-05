# Vehicle Excel Import Specification

Status: Approved owner direction, 6 December 2026. The incremental Part migration is approved for the configured Liara PostgreSQL database.

## Workbook and preview

`manifest_ramesh14_shamsi.xlsx` is the canonical source. Read only `فهرست خودروها`; ignore all other worksheets. The approved worksheet has 11 columns in source order: ردیف، نام خودرو، شماره شاسی، شماره تلفن، نام مشتری، سال ساخت، رنگ، تاریخ ورود به بندر (شمسی)، هزینه ریکاوری، مقصد، هزینه حمل. Preserve and display every original cell value, including blanks, in a read-only preview table with those exact headers and order. Source row number is data, not an editable control. No field correction, customer selection, or conflict resolution is available.

Require an explicit ISO 4217 three-letter currency selection before file selection/upload. Offer IRR, USD, and the other currencies already used by the application (EUR and AED). Never infer a currency, set a default, or convert costs. Persist imported costs with the selected currency. OPEN DECISION: whether the application should support any additional currencies beyond IRR, USD, EUR, and AED.

## Validation and duplicate handling

The sole row validation rule is that the stored chassis suffix contains exactly six ASCII digits after Persian/Arabic digit normalization. A direct six-digit value is retained. For a 17-character alphanumeric VIN whose final six characters include letters, extract the last six numeric digits from the VIN; this matches the five serial formats in the canonical workbook whose final VIN characters are not all numeric. Display the original value unchanged. Values that do not provide six numeric digits fail. Empty or malformed optional fields never invalidate a row; unsupported optional values are retained in preview and omitted from typed operational fields where they cannot be represented. Regression coverage reads all 56 records from `manifest_ramesh14_shamsi.xlsx`; rows 6, 21, 24, 45, and 55 are specifically covered for this VIN serial extraction.

Automatically skip every duplicate vehicle: keep the first occurrence of a chassis suffix in the workbook and skip later occurrences; also skip a suffix already present in the database. There is no collision confirmation. Persist row outcomes and distinguish imported, skipped, and failed counts.

## Customer identification and persistence

When customer name and phone are both present, reuse a customer only when both normalized values match; otherwise create the customer. When phone is absent and name is present, reuse the normalized-name match or create a customer without a phone. Reuse the same created customer for all matching rows in the batch. If both identity fields are absent, import the vehicle without a customer. No employee action is required. Normalization trims whitespace and applies Unicode NFKC; phone digits are normalized to ASCII and comparison ignores formatting punctuation. OPEN DECISION: when a phone is present but the customer name is empty, no usable customer identity exists; current behavior imports without assigning a customer.

Confirmation uses the authenticated uploader, preview token, and atomic batch claim. Each eligible row is persisted idempotently in a transaction containing the vehicle, automatic customer relationship when identifiable, open shipment case and initial history, vessel shipment association, costs, and successful row outcome. Create the batch vessel only when at least one valid pending row remains, so invalid-only and duplicate-only batches do not create empty vessel records. Different eligible batches may create distinct shipments with the same vessel name. Each row transaction has an explicit 30-second timeout and a transaction-scoped chassis lock followed by a database duplicate recheck. An unexpected failure leaves the row uncommitted and makes the processing lease immediately recoverable; if the request is interrupted before its error handler runs, the authenticated status check resumes work when the two-minute lease expires. Committed rows are never repeated. Final counts come from persisted row outcomes. No success response appears until persistence is complete. Confirmation may return an in-progress state only while work is active; the client keeps the confirmation button disabled and polls automatically until persisted completion or recovery.

## UI, history, and APIs

- Currency and vessel name are required before upload; part is optional and accepts positive integer digits in Persian, Arabic, or English. Normalize digits and leading zeroes before saving the part on the batch's vessel shipment. Keep the canonical 11 workbook columns unchanged.
- Import preview and history show vessel name and the linked vessel shipment's current part; an absent part displays «تعیین نشده».
- Preview is an immutable table of the 11 source columns and values. Validation status and errors are presented separately from that source table.
- Confirmation shows loading, disables repeat submission, and reports progress when processing continues asynchronously. On completion show imported, skipped, and failed counts and refresh vehicle data and import history. Errors are clear and Persian.
- `POST /api/vehicles/import/preview` accepts an authenticated XLSX and explicit currency, saves the parsed snapshot, and returns source data.
- `POST /api/vehicles/import/confirm` accepts `{batchId}` and the HttpOnly preview token; return persisted completion counts or an explicit in-progress response.
- History reports persisted imported, skipped, and failed totals and row outcomes.
- Preserve file/row limits, reject malformed workbooks, do not trust client preview values during confirmation, and do not retain raw workbooks.

## Acceptance and regression coverage

Cover exact worksheet/header order and ignored sheets; full VIN suffix extraction and exact-six-digit validation; first duplicate retention; all-column read-only source preview; explicit supported currency persistence; automatic exact name/phone matching and per-batch reuse; optional empty/invalid fields; Persian/Arabic/English part digits and invalid part rejection; distinct same-name batches with different or repeated parts; complete vehicle/customer/case/history/vessel/cost associations; transaction rollback and recovery; retry idempotency; actual imported/skipped/failed history totals; duplicate confirmation prevention; and Persian loading/success/error states. Run automated tests, TypeScript validation, ESLint, production build, and Liara PostgreSQL verification using temporary fixtures.
