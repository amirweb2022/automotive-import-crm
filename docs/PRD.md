# Automotive Import Operations CRM

PRODUCT REQUIREMENTS DOCUMENT (PRD) | Version 2.0 | 19 November 2026

Status: Product scope baseline; implementation is in progress. See the dated owner direction below for approved changes to the MVP workflow.

Document language: English. Product interface language: Persian (RTL).

## Owner direction — 4 December 2026

The project owner authorized completion of the remaining implementation and verification work with these scope decisions, which supersede conflicting earlier MVP wording in this document:

- Vehicle registration through Excel import is the primary workflow; manual vehicle registration remains available as a secondary action.
- Vessel shipments are the active sea grouping workflow. Legacy voyage pages and APIs are disabled; existing voyage records and historical references remain preserved.
- Excel import uses the canonical 11-column Persian vehicle worksheet as a read-only preview, extracts the last six displayed chassis characters, skips exact duplicates only within the current batch, selects currency explicitly, and identifies customers automatically by normalized name and phone. See [vehicle Excel import specification](specs/vehicle-excel-import.md).
- Import batches accept an optional positive integer Part (پارت), stored on their distinct vessel shipment. Vessel name and part are searchable, filterable, auditable, and displayed throughout vehicle/case operations, reports, and exports. See [shipment case relationship](specs/shipment-case-grouping.md).
- SMS is outside the product scope and has been removed from the application. Customer updates are available through permanent tracking links.
- Permanent customer tracking pages are public, read-only, token-scoped pages with no internal navigation; only open shipment cases and customer-approved vehicle/status/parking fields are displayed.
- Staff status updates may select any canonical status while preserving clearance guards, case lifecycle, transport assignment integrity, and append-only status history.
- The explicit scope in this change authorizes preparing and applying the required tracking/status migrations in the target development environment; this supersedes the earlier migration restriction above.
- At the time of this direction, migrations could be prepared but not applied by the implementation agent. A subsequent approved request authorizes applying the migrations required for public tracking and status/lifecycle changes when the configured database is reachable.

## Owner direction — 6 December 2026

The project owner authorized replacing VIN-format validation in vehicle intake and Excel import:

- Treat chassis numbers as strings of any length and character composition. For Excel, extract the final six characters of the cell's displayed text, or keep the complete value when it has fewer than six characters. Preserve letters, case, and leading zeroes; accept blank values.
- The only business validation in an Excel batch is exact, case-sensitive duplicate chassis-number detection within that batch. Import the first occurrence and skip later occurrences. Matching values in other batches remain importable.
- Keep workbook structure/file checks and required batch metadata (vessel name and explicit currency). Preserve vehicle, customer, shipment case, vessel, cost, and import-history behavior. See [vehicle Excel import specification](specs/vehicle-excel-import.md).
- Apply the separate incremental chassis schema migration to Liara and verify the import with temporary fixtures, preserving existing records and relationships.

## 1. Product Summary

Build a browser-based, multi-user operations system for an automotive import company. Replace spreadsheets and chat-based tracking with a single operational record for each vehicle. Track purchase/receipt in Dubai, vessel voyages to Bandar Lengeh, unloading, onward carrier transport, arrival behind the customs fence, document handover, and optional company-managed clearance. Give customers read-only access to approved shipment information through permanent tracking links.

## 2. Goals, Outcomes, and Scope

- One authoritative vehicle record with full ownership, transport-assignment, and status history.
- Fast individual and Excel-template bulk intake with preview and row-level validation.
- Reliable multi-vehicle vessel and carrier operations, including reassignment and exceptions.
- Transparent costs and payment status per vehicle without in-app payments.
- Usable, accessible Persian RTL experience for staff with minimal training.
- Auditable updates, secure staff access, and customer tracking links that expose only approved information.
MVP exclusions: interactive customer portal (tracking is read-only), file/document uploads, GPS/live tracking, advanced accounting, online payments, automated ETA, sophisticated analytics, external Dubai representative access.

## 3. Users and Permissions

Initially approximately six staff members; scalable up or down. All staff may view and edit all vehicle records. Account management, system configuration, and destructive administrative actions should be administrator-only. Exact role assignments are deferred. Every significant write is attributed to an authenticated user.

## 4. Operational Workflow

| Step | Operation | Expected data / outcome |
| --- | --- | --- |
| 01 | Register vehicle | Chassis number is a string of any length and character composition, including blank; manufacturer, model, year, price optional; customer optional; seller identified when known. Existing vehicle identifiers remain supported. |
| 02 | Dubai receipt | Seller/handover party and information communicated by Mr. Shabani; staff records event. |
| 03 | Vessel loading | Assign vehicle to voyage; vessel name, bill of lading number, loading/departure/estimated arrival dates. |
| 04 | Sea transit | Voyage departs Dubai toward Bandar Lengeh; customer status event. |
| 05 | Bandar Lengeh unloading | Authorized employee confirms arrival/unloading; parking hold possible. |
| 06 | Onward transport | Assign multiple vehicles to carrier trip; same destination per trip; driver and transporter plate. |
| 07 | Destination arrival | Confirm behind-fence arrival; record free-text parking location. |
| 08 | Handover / clearance | If customer clears: close after document handover. If company clears: In Clearance -> Cleared, then handover/close. |

## 5. Core Business Rules

- Vehicle intake preserves the submitted chassis-number string. Excel import stores the last six displayed characters (or the full shorter value); chassis values are non-unique. Use a separate internal immutable vehicle ID and a separate shipment/case ID to allow repeat shipments.
- Company-owned vehicles may exist without a buyer; assignment or sale before destination arrival is allowed. Preserve ownership/customer-assignment history and effective dates.
- Customer, owner, seller, service buyer, and document recipient are distinct concepts even if the same person fills several roles.
- Each shipment case belongs to exactly one vehicle and has independent status, status history, clearance process, and lifecycle. A vehicle may have multiple historical shipment cases but at most one open case.
- One voyage has many vehicle cases; vessels have many voyages. One carrier trip has many vehicle cases with one common destination and vehicle-based capacity.
- Keep previous voyage/carrier assignments when reassigning a vehicle; prevent conflicting concurrent active assignments.
- Employees can confirm behind-fence arrival; no separate manager approval is required.
- Parking location is free text; destination is selected from a configurable list initially including Jolfa, Amirabad, Bandar Anzali, Khorramshahr, Kish, and Qeshm.
- Kish and Qeshm may involve road and/or additional sea legs; model transport legs flexibly rather than hard-coding a single road leg.
- Each vehicle can have multiple costs with independent amount, currency, payment amount, payment state, and dates. No payment processing.
- ETA behind the fence is entered and revised manually by staff; display it as an estimate, not live tracking.
- Public tracking links use permanent customer tokens and show only approved fields for open shipment cases. They do not expose internal navigation or administrative data.
- If customer arranges clearance, the company closes the case after document handover; company clearance uses only In Clearance and Cleared statuses.
- Document handover records recipient name and date. File uploads are deferred.
- Preserve event and ownership history. Corrections must create traceable audit entries rather than silently erasing history.
## 6. Functional Requirements

| ID | Requirement |
| --- | --- |
| FR-01 Vehicle registry | Create/edit/search vehicle by chassis number, accept it as an unrestricted string, optional attributes, customer assignment, detailed timeline, case closure. |
| FR-02 Parties and ownership | Individual/company customers, sellers, contacts, owner changes with history and effective date. |
| FR-03 Excel import | Import the approved 11-column XLSX worksheet, show a read-only preview, extract the last six displayed chassis characters, validate only exact duplicates within the batch, select cost currency explicitly, automatically identify customers, and preserve transactional imported/skipped/failed outcomes. |
| FR-04 Vessel voyages | Vessels, voyage records, bill of lading reference, schedule, vehicle manifest, group events. |
| FR-05 Port operations | Bandar Lengeh unloading, holds, staging, exception notes, group confirmation. |
| FR-06 Transport legs | Drivers, carriers, plate numbers, trip manifests, one destination per carrier trip, reassignment and mixed-mode legs. |
| FR-07 Destination and handover | Behind-fence confirmation, free-text parking, manual ETA, clearance responsibility, handover, closure. |
| FR-08 Cost ledger | Per-vehicle line items, category, currency, amount, paid/unpaid/partial, payment reference/date, outstanding balance. |
| FR-09 Customer tracking | Permanent token-scoped tracking links expose approved vehicle, status, and parking information for open cases. |
| FR-10 Dashboard and reports | Status counts, destination/voyage filters, delayed vehicles, cost balances, activity, exports. |
| FR-11 Staff and security | Login, sessions, basic admin access, audit log, secure remote access. |
| FR-12 Operational exceptions | Parking holds, destination changes, reassignment, cancellation, correction reason and event history. |

## 7. Conceptual Data Model

Suggested entities: Vehicle, ShipmentCase, Party, PartyRole, OwnershipHistory, CustomerAssignmentHistory, Vessel, Voyage, VoyageCaseAssignment, TransportLeg, CarrierTrip, CarrierTripCaseAssignment, Driver, Transporter, Destination, VehicleStatusEvent, ParkingRecord, ClearanceRecord, DocumentHandover, VehicleCost, CostPayment, StaffUser, AuditLog, ImportBatch, ImportRow. See [shipment case relationship](specs/shipment-case-grouping.md) for the approved one-vehicle-per-case and multi-case transport behavior.

## 8. Nonfunctional Requirements and Security

- Persian-first RTL UI; staff-entered operational dates use ISO Gregorian date-only values and may be displayed in Jalali format. System audit timestamps remain timezone-aware canonical timestamps; use consistent number formatting.
- Accessible contrast, keyboard navigation, visible focus, clear error messages, large click targets, and responsive layouts.
- Secure remote access over HTTPS; hashed passwords, secure session cookies, CSRF protections where applicable, rate limits, least-privilege administrative functions.
- Newly created or reset employee passwords must contain 4–12 characters. Existing passwords remain valid for login. Because short passwords are easier to guess, retain password hashing, login rate limiting, secure sessions, and administrator-only account management; see [application performance and authentication hardening](specs/application-performance-and-auth-hardening.md).
- Database transactions for grouped writes; indexes on VIN, active status, destination, voyage, and timestamps.
- Backup and restore procedures tested before launch; audit logs and monitoring for failed background jobs.
- Target scale: 50–200 vehicles/month, ~6 initial users; verify performance with representative data.
- Customer tracking pages expose only approved shipment information and omit sensitive driver/customer details.
- Define operational retention, incident response, and data access policies before production.
## 9. Technical Architecture (Proposed, Not Locked)

Next.js (App Router), TypeScript, React, Tailwind CSS, shadcn/ui, React Hook Form + Zod, TanStack Query/Table, PostgreSQL through `pg`, ExcelJS or SheetJS, Vitest, and Playwright. Modular monolith; business rules in domain services, not HTTP route handlers. Deploy the app and database with environment separation (development/staging/production).

## 10. UX Direction — ClearOps

Design language: modern enterprise operations console. Persian RTL, Vazirmatn, restrained navy/blue accent, neutral light surfaces, generous spacing, consistent typography, semantic status colors with text labels, minimal decorative elements. Mobile-friendly but optimized for desktop operations.

- Dashboard: actionable cards for awaiting unloading, awaiting carrier, overdue ETA, and behind-fence arrivals. Avoid vanity metrics.
- Vehicle list: sticky filters, chassis-number search, saved views, visible current status, destination, ETA, owner/customer, last update, bulk actions.
- Vehicle detail: clear summary header; next-action panel; chronological event timeline; tabs for transport, parties, costs, and audit history.
- Forms: guided steps, explicit required fields, inline validation, sensible defaults, unsaved-change warnings, and confirmation for irreversible actions.
- Create and edit actions open shared responsive dialogs; destructive actions require confirmation and enforce ADMIN authorization and relational-history restrictions.
- Vehicle, carrier, voyage, and trip selectors search user-facing identifiers and submit database IDs internally. Voyages and carriers receive generated unique readable identifiers.
- Sidebar navigation groups related destinations, scrolls independently, and keeps account/logout controls in a fixed footer; users can switch between expanded and compact states.
- Bulk import: select currency and vessel -> upload -> exact read-only worksheet preview -> confirm -> persisted import receipt.
- Bulk status update: select manifest -> preview affected vehicles -> confirm once -> per-vehicle result report.
- Plain-language Persian labels: show what happened, current location as last reported, what is next, and who is responsible.
- Use empty, loading, error, and success states; never use color alone to convey status.
## 11. TDD and Specification-Driven Development Policy

Every feature follows: requirement -> executable acceptance criteria -> failing test (RED) -> minimal implementation (GREEN) -> refactor -> regression checks -> review. Test pyramid: domain unit tests, repository/service integration tests against PostgreSQL, API tests, UI component tests, and Playwright critical-path E2E tests. Avoid mocking the business logic under test.

Use a specification workflow with tools such as ToSpeck where supported. Exact ToSpeck package, commands, and compatibility must be verified before adoption; no assumed CLI syntax. Store canonical requirements and design decisions in the repository, independent of tool vendor. Each specification maps to relevant test cases; GitHub Issues are optional and are not a prerequisite for implementation when project owner authorization is provided.

## 12. GitHub Workflow and Definition of Done

Use milestones and pull requests where appropriate. Issue tracking is optional. Protect main, require CI and review.

- Work should be scoped to a measurable output; split larger efforts where useful.
- A pull request adds or updates tests and documents schema migrations or UI changes.
- Definition of Done: acceptance tests pass, unit/integration/E2E coverage appropriate, lint/typecheck/build pass, no high-severity security issues, documentation updated, reviewed, deployed to staging if relevant.
- A phase closes only after its exit checklist and demo scenarios pass.
## 13. Phase-by-Phase Implementation Roadmap

### P0 — Discovery and repository foundation

| Issue | Small deliverable |
| --- | --- |
| P0-01 | Confirm workflow and status glossary |
| P0-02 | Approve MVP boundaries and open decisions |
| P0-03 | Set up repository, branch protections, issue templates |
| P0-04 | Define spec folder, ADR template and ToSpeck evaluation |
| P0-05 | Initialize Next.js/TypeScript/lint/format |
| P0-06 | Configure Vitest, Playwright and CI |
| P0-07 | Set up local PostgreSQL, staging environment and secrets |
| P0-08 | Create design tokens and RTL layout shell |

Phase exit gate: Exit: CI green, app shell works in RTL, specifications and issue process approved.

### P1 — Data model, identity and audit

| Issue | Small deliverable |
| --- | --- |
| P1-01 | Write data invariants and schema tests |
| P1-02 | Implement parties and contacts schema |
| P1-03 | Implement vehicle and case schema with string-valued chassis numbers |
| P1-04 | Implement ownership/customer assignment history |
| P1-05 | Implement staff authentication and session tests |
| P1-06 | Implement admin/staff access boundaries |
| P1-07 | Implement audit trail and transaction conventions |
| P1-08 | Create reusable form, table, empty/error states |

Phase exit gate: Exit: staff can sign in; schema and audit integration tests pass.

### P2 — Vehicle, party and Excel intake

| Issue | Small deliverable |
| --- | --- |
| P2-01 | Party create/edit/list with validation tests |
| P2-02 | Vehicle create/edit and chassis-number search |
| P2-03 | Customer assignment and reassignment history |
| P2-04 | Vehicle search/filter and details view |
| P2-05 | Define and generate Excel template — Implementation present; verification pending |
| P2-06 | Excel parser and per-row validation tests — Implementation present; verification pending |
| P2-07 | Import preview and duplicate resolution UI — Implementation present; verification pending |
| P2-08 | Transactional import, results and error report — Blocker fixes implemented; verification pending |
| P2-09 | E2E: manual intake and bulk intake — Coverage added; not executed |

Phase exit gate: Exit: staff can register vehicles individually and in bulk, with reliable validation.

### P3 — Vessel and port operations

| Issue | Small deliverable |
| --- | --- |
| P3-01 | Vessel/voyage schema and tests |
| P3-02 | Voyage create/edit and bill of lading fields |
| P3-03 | Assign/reassign vehicles to voyages with history |
| P3-04 | Voyage manifest and bulk selection UI |
| P3-05 | Loading and departure status transitions |
| P3-06 | Bandar Lengeh arrival/unloading bulk confirmation |
| P3-07 | Port hold and exception handling |
| P3-08 | E2E: Dubai to Bandar Lengeh |

Phase exit gate: Exit: voyage manifest and unloading workflow pass multi-vehicle E2E tests.

### P4 — Carrier, destination and closure

| Issue | Small deliverable |
| --- | --- |
| P4-01 | Driver/transporter registry |
| P4-02 | Carrier trip schema and same-destination invariant |
| P4-03 | Assign/reassign vehicles to carrier trips |
| P4-04 | Road/sea transport-leg abstraction |
| P4-05 | Carrier loading/departure and arrival events |
| P4-06 | Behind-fence arrival and parking text |
| P4-07 | Manual ETA entry and revisions |
| P4-08 | Customer vs company clearance branch |
| P4-09 | Document handover and case closure |
| P4-10 | E2E: full transport and both clearance branches |

Phase exit gate: Exit: complete vehicle journey is usable without spreadsheets.

### P5 — Costs, customer tracking and reporting

Implementation status (5 December 2026): customer tracking links, operational reporting, and the vehicle cost ledger are implemented. The PostgreSQL migration and application SQL have been verified against Liara. Finance read queries have live coverage; cost create/update/payment writes remain unverified because the Liara database has no cost categories and their approved seed values remain an open decision. See [vehicle cost ledger specification](specs/vehicle-cost-ledger.md), [tracking links specification](specs/tracking-links.md), and [financial reporting and exports runbook](runbooks/financial-reporting-exports.md). SMS functionality and its planned implementation are out of scope.

| Issue | Small deliverable |
| --- | --- |
| P5-01 | Per-vehicle cost categories and schema |
| P5-02 | Independent payment status and balance calculations |
| P5-03 | Cost screens and exports |
| P5-04 | Permanent customer tracking links |
| P5-05 | Token-scoped public tracking page |
| P5-06 | Tracking visibility and privacy rules |
| P5-09 | Operational dashboard and filters |
| P5-10 | ADMIN financial reporting, filtered CSV/XLSX exports, and acceptance tests |

Phase exit gate: customer tracking remains token-scoped; costs and reports reconcile.

### P6 — UX hardening, security and reliability

| Issue | Small deliverable |
| --- | --- |
| P6-01 | Usability test with representative staff tasks |
| P6-02 | Keyboard, contrast and RTL accessibility review |
| P6-03 | Bulk-operation safety and confirmation tests |
| P6-04 | Security review, rate limits and authorization tests |
| P6-05 | Performance tests with representative volume |
| P6-06 | Backup/restore and failure recovery rehearsal |
| P6-07 | Regression suite and production monitoring |
| P6-08 | Staff-facing help and operational runbook |

Phase exit gate: Exit: usability, security, backup and regression gates approved.

### P7 — Launch and handover

| Issue | Small deliverable |
| --- | --- |
| P7-01 | Prepare legacy Excel migration mapping |
| P7-02 | Dry-run data migration and reconciliation |
| P7-03 | Production deployment and secrets setup |
| P7-04 | End-to-end acceptance with staff |
| P7-05 | Train staff and publish quick-start guide |
| P7-06 | Cutover, rollback plan and hypercare |
| P7-07 | Handover architecture, tests and maintenance docs |

Phase exit gate: Exit: signed acceptance, production monitoring, backup and support ownership in place.

## 14. Example GitHub Issue Contract

Title: [P3-03] Preserve voyage reassignment history

Context: A vehicle may move from one planned voyage to another without losing its earlier assignment.

Acceptance criteria: (1) A vehicle has at most one active voyage assignment. (2) Reassignment closes the previous assignment and creates a new one in one transaction. (3) Timeline shows both assignments with actor and timestamp. (4) Invalid/conflicting reassignment fails with a clear error.

TDD: first add failing integration tests for each invariant; implement service; add API and UI tests; verify regression and migration. Dependencies: P3-01, P1-07. Deliverable: reviewed PR and green CI.

## 15. Documentation and Prompt Standards

All repository documents, specifications, GitHub Issues, pull requests, commit descriptions, and AI prompts must be written in English. User-facing labels and customer-facing text must be in Persian. Maintain English source keys for translations. Suggested repository documents: docs/PRD.md, docs/architecture.md, docs/domain-model.md, docs/status-machine.md, docs/ux-guidelines.md, docs/testing-strategy.md, docs/decisions/ADR-*.md, docs/runbooks/*.md, specs/<feature>/requirements.md, design.md, tasks.md.

Reusable AI task prompt (English): "Read docs/PRD.md and the relevant feature specification. List assumptions and affected modules. Write failing tests for the acceptance criteria first. Implement the smallest change that passes them. Run unit, integration, typecheck, lint, and relevant E2E checks when authorized. Summarize changes, tests, risks, and any open decisions. Do not expand scope without approval."

## 16. Risks, Open Decisions, and Change Control

- Confirm any future changes to customer tracking visibility rules.
- Confirm actual payment currency/cost categories and whether partial payments are used.
- Approved Excel workbook format and invalid-row handling are defined in [the vehicle Excel import specification](specs/vehicle-excel-import.md).
- Confirm exact role permissions and which administrative actions require restricted access.
- Confirm transport-leg details for Kish and Qeshm and how vessel transfer events are reported.
- Confirm whether multiple distinct transport cases for the same vehicle will be supported in MVP; keep schema extensible.
- Confirm retention, hosting region, backup frequency, and expected availability before production.
- Change requests after MVP approval require impact analysis, estimate, and revised milestone; a GitHub Issue is optional.
## 17. Release Acceptance Scenarios

- Create a company-owned vehicle without a buyer; assign a buyer later and retain assignment history.
- Import a spreadsheet with unrestricted chassis strings and repeated values; verify first occurrence import, within-batch duplicate skips, and no chassis-format invalid rows.
- Load vehicles for multiple customers onto one voyage and confirm unloading at Bandar Lengeh.
- Assign six vehicles with different buyers to one carrier trip for Bandar Anzali; reject mixed destinations.
- Move a vehicle to a different voyage/carrier trip and verify history remains intact.
- Confirm behind-fence arrival and parking location; record manually supplied ETA changes.
- Close a customer-clearance case after handover; complete company clearance before closure.
- Record multiple costs per vehicle and separate paid/partially-paid/unpaid states.
- Keep customer tracking links permanent, token-scoped, and limited to approved open-case fields.
- Verify staff permissions, audit history, secure sessions, backup restore, and complete journey E2E.
## 18. Execution Agreement

Proceed within the project owner-authorized scope. Before implementation, clarify the feature specification and acceptance criteria. During implementation, follow RED -> GREEN -> REFACTOR. After implementation, run authorized checks, review the change, and update docs. Do not start the next phase until the current phase exit gate is met.
