# Vehicle Intake and Operations UX

Scope: chassis-number intake, transport selectors and generated identifiers, CRUD actions, responsive forms, SMS variable editing, and application navigation.

Owner scope update (4 December 2026): Excel import is the primary vehicle intake path and vessel shipments replace the legacy voyage module. Legacy voyage routes are unavailable. SMS management screens and APIs are disabled. These decisions supersede the older voyage/SMS UI requirements below; historical data remains retained.

Owner direction update (6 December 2026): chassis intake now follows the arbitrary-length string contract in [the vehicle Excel import specification](vehicle-excel-import.md). This update supersedes numeric-length acceptance criteria and the older schema-check description in this document.

## Requirements and contracts

- New manual intake accepts the chassis-number string unchanged. Excel intake stores the last six characters of the displayed cell text, or the complete value when shorter. Length, format, and character type are unrestricted. Exact duplicates are skipped only within the current Excel batch; matching values in other batches remain importable.
- Manual vehicle intake may select an existing service customer or create one inline. Customer creation, vehicle creation, and the current customer relationship are atomic; inline customer data follows the customer duplicate checks and never changes legal ownership.
- Vehicle intake may explicitly open a ShipmentCase for that vehicle in the same atomic submission. This option is off by default; vehicle records without an active case remain supported. The case begins at `RECEIVED_IN_DUBAI` and keeps the existing case lifecycle and history rules.
- Existing chassis values remain unchanged and searchable. Chassis numbers are stored as unrestricted text and are not unique.
- Shipment-case vehicle selection searches and browses vehicles without an open case. Carrier-trip selection searches and browses active carriers. Both APIs return display data and database IDs; creation endpoints revalidate eligibility.
- Voyage identifiers are generated as `VOY-YYYY-NNNNNN` from a year-scoped counter. Carrier identifiers are generated as `CAR-NNNNNN` from a global counter. Counter allocation and record creation are transactional; database unique constraints remain authoritative. Existing identifiers are retained and seed matching counters.
- Voyage and carrier create contracts do not accept an identifier. Vehicle create contracts accept `chassisSuffix` rather than a manually entered database ID or full VIN.
- Voyage creation may optionally include eligible ShipmentCase IDs and create the voyage manifest in the same transaction. Loading confirmation remains a separate authenticated milestone.
- Shipment detail offers a contextual carrier-trip creation action with its case preselected. Carrier, shared destination, schedule, and server-side capacity checks remain required.
- `POST /api/vehicles/intake` accepts the vehicle fields plus optional `customerId` or `newCustomer`, `createShipmentCase`, and case fields. It returns the vehicle ID and optional ShipmentCase ID; selecting both customer choices is invalid.
- `POST /api/voyages` accepts optional unique `shipmentCaseIds`; the voyage and selected assignments/legs are created atomically. No manifest is required to create the voyage.
- Mutable record lists expose edit and delete actions. Edit opens a responsive dialog. Delete is ADMIN-only, confirmed, and restricted when referenced data or operational history exists. Shipment, clearance, employee, and SMS template history is preserved; employees are deactivated and SMS templates are versioned.
- Each vehicle row provides `مشاهده جزئیات` navigation to that vehicle's details page alongside edit and delete actions. Manufacturing year displays as ungrouped ASCII digits across vehicle surfaces.
- Vehicle details and embedded customer/cost panels use correct Persian copy and RTL direction. Known operational statuses have Persian labels; unknown values use a Persian fallback.
- Across forms, omitted fields on partial updates remain unchanged, explicit `null` clears nullable data, and blank optional text normalizes to `null`. Empty optional controls must not weaken validation for required fields.
- Create/Add actions open a shared dialog on desktop and full-screen dialog on narrow screens. Direct create routes remain available as fallback.
- SMS templates expose Persian labels for all supported variables. Insertion creates atomic non-editable tokens at the caret; removal deletes a whole token. Serialization preserves `{{customerName}}`, `{{vehicleIdentifier}}`, `{{shipmentStatus}}`, and `{{eventDate}}` exactly.
- Sidebar navigation uses collapsible groups and an independently scrollable region. The account/logout footer stays visible, and the sidebar supports expanded and compact states with RTL responsive behavior.

## Acceptance criteria and test map

1. Suffix validation accepts six ASCII/Persian/Arabic digits and leading zeroes; it rejects letters and other lengths. See `lib/vehicles/validation.test.ts`.
2. Manual and Excel creation preserve arbitrary chassis text and leading zeroes; only later exact duplicates in the same Excel batch are skipped. See `lib/vehicles/validation.test.ts` and `lib/vehicles/excel.test.ts`.
3. Search finds existing and newly imported chassis strings. Selectors show eligible records, submit internal IDs, and creation rejects stale eligibility. See vehicle search/API and transport service/API tests.
4. Voyage/carrier creation omits identifiers from client payloads and generates unique formatted codes under concurrent counter allocation. See `lib/transport/identifiers.test.ts` and `lib/transport/validation.test.ts`.
5. Delete APIs reject non-admin users and records with dependent history; the UI confirms deletion and handles conflicts without hiding server errors. See admin record route tests.
6. Responsive create/edit dialogs preserve validation, pending state, API errors, focus behavior, and the existing create/detail workflow. Cover all list entry points with component or E2E tests.
7. SMS editor inserts at the current caret, keeps variable chips atomic, removes a whole chip, preserves Persian text and serializes source identifiers. See `components/sms/token-editor.test.tsx` and SMS template API tests.
8. Sidebar groups collapse, navigation scrolls independently, account/logout remains visible, and compact/mobile states preserve RTL navigation. See `components/app-shell.test.tsx` and responsive E2E coverage.
9. Vehicle rows link to their matching details page; vehicle details and embedded panels present Persian RTL labels/statuses, a Persian unknown-status fallback, and ungrouped ASCII manufacturing years. See `components/vehicles/vehicle-list.test.tsx`, `components/vehicles/vehicle-costs.test.tsx`, and `lib/vehicles/presentation.test.ts`.
10. Optional vehicle, customer, transport, clearance, cost, and filter values accept the absent/blank/null representation allowed by each contract, while required fields still reject empty values. See `lib/vehicles/validation.test.ts`, `lib/customers/optional-fields.test.ts`, `lib/transport/optional-fields.test.ts`, `lib/clearance/optional-fields.test.ts`, `lib/costs/optional-fields.test.ts`, `lib/reports/validation.test.ts`, and `lib/reports/finance-validation.test.ts`.
11. Vehicle intake can select an existing customer or atomically create and assign a new service customer; optional case creation is all-or-nothing and does not change ownership. See vehicle intake service/API and form tests.
12. Voyage creation with a manifest preserves assignment and leg history atomically; shipment contextual trip creation preselects the selected eligible case and still enforces trip capacity. See transport service/API and component tests.

## Database migration

Keep the existing non-unique chassis search index and use unrestricted text storage without a chassis-format check. Apply the separate incremental migration in `database/migrations/003_vehicle_chassis_text.sql`; create transactional identifier counters seeded from matching existing generated codes. Do not rewrite existing vehicle values or cascade-delete operational history.

## Temporary transport module deactivation

- Central feature configuration controls land-trip and carrier flags, disabled by default. The legacy sea-voyage module remains disabled regardless of environment flags; vessel shipments use their separate active workflow. The configuration controls navigation, direct module pages, contextual actions, selectors, and operational API writes.
- Sidebar entries remain visible with a Persian `به‌زودی` badge and are not navigable while their flag is disabled. Direct module pages are unavailable during that period.
- Disabled modules remain in source and database. Their records, relationships, and historical assignments are retained; shipment details and reports may display historical transport data read-only.
- Vehicle registration and shipment-case creation remain usable without transport records or assignments. Shipment status progression through transport milestones is manual and follows the existing sequential transition policy.
- Acceptance checks cover independent flag behavior, blocked module pages/API writes/selectors, hidden contextual operations, vehicle/case intake without transport, and retained historical detail/report data.
