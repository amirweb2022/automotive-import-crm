# Vehicle Intake and Operations UX

Scope: chassis-suffix intake, transport selectors and generated identifiers, CRUD actions, responsive forms, SMS variable editing, and application navigation.

## Requirements and contracts

- New manual and Excel vehicle intake accepts exactly six numeric chassis digits, normalizing Persian and Arabic digits while preserving leading zeroes. Suffixes may repeat within a file or in the database.
- Existing 17-character VIN values remain unchanged and searchable. The database accepts those legacy values and new six-digit suffixes; the suffix column is indexed but not unique.
- Shipment-case vehicle selection searches and browses vehicles without an open case. Carrier-trip selection searches and browses active carriers. Both APIs return display data and database IDs; creation endpoints revalidate eligibility.
- Voyage identifiers are generated as `VOY-YYYY-NNNNNN` from a year-scoped counter. Carrier identifiers are generated as `CAR-NNNNNN` from a global counter. Counter allocation and record creation are transactional; database unique constraints remain authoritative. Existing identifiers are retained and seed matching counters.
- Voyage and carrier create contracts do not accept an identifier. Vehicle create contracts accept `chassisSuffix` rather than a manually entered database ID or full VIN.
- Mutable record lists expose edit and delete actions. Edit opens a responsive dialog. Delete is ADMIN-only, confirmed, and restricted when referenced data or operational history exists. Shipment, clearance, employee, and SMS template history is preserved; employees are deactivated and SMS templates are versioned.
- Create/Add actions open a shared dialog on desktop and full-screen dialog on narrow screens. Direct create routes remain available as fallback.
- SMS templates expose Persian labels for all supported variables. Insertion creates atomic non-editable tokens at the caret; removal deletes a whole token. Serialization preserves `{{customerName}}`, `{{vehicleIdentifier}}`, `{{shipmentStatus}}`, and `{{eventDate}}` exactly.
- Sidebar navigation uses collapsible groups and an independently scrollable region. The account/logout footer stays visible, and the sidebar supports expanded and compact states with RTL responsive behavior.

## Acceptance criteria and test map

1. Suffix validation accepts six ASCII/Persian/Arabic digits and leading zeroes; it rejects letters and other lengths. See `lib/vehicles/validation.test.ts`.
2. Manual and Excel creation allow duplicate suffixes; the import template documents text entry and preserves leading zeroes. See `lib/vehicles/service.test.ts` and `lib/vehicles/excel.test.ts`.
3. Search still finds full legacy VINs and six-digit suffixes. Selectors show eligible records, submit internal IDs, and creation rejects stale eligibility. See vehicle search/API and transport service/API tests.
4. Voyage/carrier creation omits identifiers from client payloads and generates unique formatted codes under concurrent counter allocation. See `lib/transport/identifiers.test.ts` and `lib/transport/validation.test.ts`.
5. Delete APIs reject non-admin users and records with dependent history; the UI confirms deletion and handles conflicts without hiding server errors. See admin record route tests.
6. Responsive create/edit dialogs preserve validation, pending state, API errors, focus behavior, and the existing create/detail workflow. Cover all list entry points with component or E2E tests.
7. SMS editor inserts at the current caret, keeps variable chips atomic, removes a whole chip, preserves Persian text and serializes source identifiers. See `components/sms/token-editor.test.tsx` and SMS template API tests.
8. Sidebar groups collapse, navigation scrolls independently, account/logout remains visible, and compact/mobile states preserve RTL navigation. See `components/app-shell.test.tsx` and responsive E2E coverage.

## Database migration

Drop the unique VIN index, add a non-unique search index and a check allowing existing 17-character values or six-digit suffixes, and create transactional identifier counters seeded from matching existing generated codes. Do not rewrite existing vehicle identifiers or cascade-delete operational history.
