# UI Redesign Route Checklist

> **Historical note (23 November 2026):** The Phase 3 entries below document the earlier ClearOps-focused redesign. They are not evidence that the subsequently approved Premium Indigo Minimal requirements were implemented. The audit and implementation status for that approval is recorded in the addendum at the end of this file.

Scope: PRD ClearOps UX direction and accessibility requirements. Preserve route behavior, authorization, business rules, database storage, and API contracts.

## Route inventory and current completion

The App Router contains 34 `page.tsx` files: 33 product routes and the framework `/_not-found` fallback. This audit is static; browser verification remains deferred to the project owner.

| Route(s) | Screen | Status |
| --- | --- | --- |
| `/login` | Authentication | Partial: shared typography, RTL and focus; route interaction and responsive review remain |
| `/` | Dashboard | Focused pass: operational overview hierarchy, current-state scope note, differentiated metric cards, primary shipment link, report-specific filter visibility, loading/error/empty feedback; existing report tabs and actions retained |
| `/vehicles` | Vehicle list | Focused pass: search intent/helper text, VIN-readable table cells, clear actions and empty/no-match guidance, responsive table and pagination retained |
| `/vehicles/new` | Vehicle registration | Existing workflow preserved; route unchanged in this redesign pass |
| `/vehicles/[id]` | Vehicle detail and ledger | Focused pass: operational status in summary header, readable VIN with copy control, improved section hierarchy; Jalali date display for ledger activity; relationship, shipment, cost and permission behaviors preserved |
| `/vehicles/import` | Excel import | Focused pass: workflow panels, responsive file control/table, readable preview hierarchy and status/error presentation styles; browser usability review remains |
| `/customers` | Customer list | Focused pass: search helper, total, semantic customer type, clearer record action, distinct first-run and no-match states, responsive table and pagination retained |
| `/customers/new`, `/customers/[id]/edit` | Customer forms | Focused pass: contextual form intro, contact input hints/autocomplete, required field guidance, responsive fields and existing API/server validation feedback retained |
| `/customers/[id]` | Customer detail | Focused pass: customer identity/type summary, active/history relationship counts, contact hierarchy and vehicle cards with VIN, relationship state and operational status; edit/link actions retained |
| `/shipments`, `/shipments/new`, `/shipments/[id]` | Shipment cases | Phase 2 implementation complete: searchable case list; shared Jalali ETA/handover controls; operational overview with status, lifecycle, vehicle, responsibility, ETA, parking, clearance link, completed/current/pending stages, transport legs, status and operational history, and guarded handover/closure actions. Existing transition behavior retained. Browser/staff visual review remains deferred. |
| `/voyages`, `/voyages/new`, `/voyages/[id]` | Sea voyages | Phase 2 implementation complete: searchable list, Jalali schedules/milestones, clear voyage summary, eligible vehicle assignment search, assigned manifest, loading/departure/arrival actions and responsive tables. Existing assignment behavior retained. Browser/staff visual review remains deferred. |
| `/carrier-trips`, `/carrier-trips/new`, `/carrier-trips/[id]` | Carrier trips | Phase 2 implementation complete: searchable list, Jalali schedules/milestones, capacity and remaining-space summary, eligible vehicle assignment search, assigned manifest and departure/arrival/parking actions. Existing assignment behavior retained. Browser/staff visual review remains deferred. |
| `/carriers`, `/carriers/new`, `/carriers/[id]` | Carrier records | Focused pass through shared transport list/form/detail hierarchy, search, empty state, responsive table and control feedback |
| `/clearance`, `/clearance/[id]`, `/clearance/settings` | Customs clearance | Phase 2 implementation complete: searchable/filterable process list, eligible start actions, step-by-step status and required-step completion guard, assigned responsibility, progress, dates and activity history; removed duplicate responsibility/handover summary. Business rules retained. Browser/staff visual review remains deferred. |
| `/cost-categories` | Cost categories | Focused pass: labeled hierarchy, active/inactive visibility, responsive add/edit panels, pending/success/error and empty states |
| `/reports`, `/reports/finance` | Reports | Focused pass: Jalali date-only filters use ISO Gregorian values and inclusive end dates, operational reports expand bounds to full Tehran days for audit instants, KPI/report hierarchy, exact decimal display grouping, accessible status states, responsive tables and exports; report-specific staff visual review remains deferred |
| `/sms`, `/sms/[id]`, `/sms/templates` | SMS management | Focused pass: Persian event/status labels, explicit queued-not-sent state, message snapshot, attempt feedback, readable template table/form, active version badges, responsive layout and network/error feedback; no provider call or retry behavior added |
| `/employees`, `/employees/new`, `/employees/[id]` | Employee management | Focused pass: Persian hierarchy, search/result/empty feedback, role and active-state badges, Jalali account dates, form validation and network feedback, guarded busy states, detail identity and status summary; staff visual review remains deferred |
| `/_not-found` | Utility fallback | Framework-owned; global RTL/font/focus only |
## Timestamp field semantics

Operational dates use ISO Gregorian `YYYY-MM-DD` API/storage values and Jalali calendar selection/display. Audit timestamps remain instants. Report date filters are inclusive; filters on audit instants cover complete `Asia/Tehran` calendar days.

| Field | Route/control | Semantics | API contract |
| --- | --- | --- | --- |
| Shipment ETA | `/shipments/new`, shipment detail | Planned date selected in the Jalali calendar | ISO Gregorian `YYYY-MM-DD` to shipment case API |
| Voyage estimated departure/arrival | `/voyages/new` | Planned dates selected in the Jalali calendar | ISO Gregorian dates to voyage API |
| Carrier trip planned departure/estimated arrival | `/carrier-trips/new` | Planned dates selected in the Jalali calendar | ISO Gregorian dates to trip API |
| Voyage actual departure/arrival | `/voyages/[id]` | Observed dates selected in the Jalali calendar | ISO Gregorian dates to milestone API |
| Trip actual departure/arrival | `/carrier-trips/[id]` | Observed dates selected in the Jalali calendar | ISO Gregorian dates to departure/arrival API |
| Case ETA revision | `/shipments/[id]` | Planned date; revision history is retained | ISO Gregorian date to ETA API |
| Document handover | `/shipments/[id]` | Observed date selected in the Jalali calendar | ISO Gregorian date to handover API |
| Cost incurred date | `/vehicles/[id]` | Operational date | ISO Gregorian date to ledger API |
| Payment date | `/vehicles/[id]` | Operational date | ISO Gregorian date to payment API |
| Finance `from`/`to` | `/reports/finance` | Date-only values; inclusive lower and upper dates | ISO date filters; both selected dates included |

Operational fields use date-only API and `DATE` storage. Existing operational timestamps are migrated to the calendar date they represented in `Asia/Tehran`, preventing date shifts. Finance filters are inclusive date-only filters; audit timestamp filters cover complete Tehran calendar days.

## Verification criteria

- Jalali calendar selection returns validated ISO Gregorian date-only values.
- Operational timestamp migration uses the represented `Asia/Tehran` calendar date, preventing unintended date shifts.
- Invalid dates reject instead of rolling into another date; picker fields expose no time controls.
- Audit timestamp filters cover inclusive Tehran calendar days while audit values remain timezone-aware instants.
- Field audit above verifies every migrated operational and financial date-only control.
- Browser verification and staff visual acceptance remain deferred to the project owner.

## Phase 3 focused pass (23 November 2026)

- Vehicle cost ledger now presents exact decimal strings with digit grouping, per-currency cost/paid/outstanding summaries, category labels, payment and audit history, Tehran Jalali date/time, loading/empty/error feedback, and inactive historical category visibility.
- Cost categories expose active state in each editing panel and show save feedback.
- Finance and operational report date controls use the shared Jalali date picker with ISO date-only query parameters and inclusive date bounds. Finance tables group exact decimal strings without floating-point conversion.
- SMS event and template routes use Persian event/status labels, explicit queued-not-sent wording, immutable event message details, no-attempt feedback, active/inactive version states, and async error/busy feedback. SMS provider settings, content, sending, and retries are unchanged.
- Employee list, forms, and details use Persian labels, role and enabled-state visibility, Jalali account timestamps, accessible search/empty feedback, and guarded async error/loading states. Authorization and authentication behavior are unchanged.
- Browser review remains deferred. Full suite, typecheck, lint, build, and scoped diff verification results are recorded in the Phase 3 completion report/working session.

## Decision record

**Date-only migration:** operational timestamp columns are converted to SQL `DATE` using the stored instant's `Asia/Tehran` calendar date. Audit instants and their Tehran-local time display remain unchanged.

**Decision status:** product timezone is explicitly `Asia/Tehran`. Operational selections use date-only values; audit instants keep timezone-aware timestamps. Route-specific staff usability review and browser testing remain open verification items, not implementation decisions.

## Final static UI audit

- Static audit confirmed 34 App Router `page.tsx` files: 33 product routes plus `/_not-found`.
- Global shell applies the local Vazirmatn font, Persian document language, and RTL direction. Shared CSS provides visible keyboard focus, responsive breakpoints, table overflow handling, disabled controls, hover styling, and reduced-motion handling.
- Replaced residual question-mark transport form feedback with Persian validation and operational messages. Restored Persian titles and labels for shipment case, voyage, carrier, and carrier-trip create forms.
- Explicitly selected the Persian calendar for vehicle and shared transport date displays; operational and financial date inputs use the shared Jalali date picker.
- Removed a later duplicate status-badge declaration that overrode semantic status colors and text wrapping.
- Corrected document metadata that displayed mojibaked text.
- Manual desktop/tablet/mobile browser review, keyboard walkthrough, contrast measurement, and staff acceptance were not performed and remain required before release. In particular, long table/content wrapping and small-screen action placement need review on actual devices.

## Newly approved Premium Indigo Minimal redesign (23 November 2026)

### Acceptance criteria

- Shared UI uses the installed Tailwind CSS 4 setup, Vazirmatn, Persian RTL, a light slate surface palette, and indigo primary tokens.
- Reusable accessible shadcn/ui-style primitives are used for controls and overlays; Motion interactions respect reduced-motion preferences.
- Vehicle creation, customer creation, and customer editing are available in Sheet workflows while their direct-entry routes remain compatible.
- Existing Jalali time handling, data operations, route authorization, API contracts, and business rules remain unchanged.
- Every user-facing route is audited individually; any route not yet migrated is explicitly listed as a remaining gap.

### Source audit and implementation status

Context7 was unavailable in this coding session. The installed package manifest/types and local Next.js App Router guide were used. At audit start, no app components imported shadcn/ui primitives, Tailwind utilities were nearly absent from product TSX, no Motion package/import existed, and 751 lines of `app/globals.css` supplied most visual rules through custom classes. The old route inventory remains useful as a route map only.

| Scope | Status after this implementation |
| --- | --- |
| Shared primitives | Implemented Button, Input, Textarea, Card, Badge, Dialog/Sheet, and page-motion wrappers under `components/ui/`; composition uses Radix Dialog and Tailwind classes. |
| Design tokens | Updated shared background, text, border, and primary colors to slate/indigo; existing global legacy screen styles remain in place. |
| Motion | Added restrained page entrance and Sheet entrance with reduced-motion support. |
| Modal workflows | Vehicle create on `/vehicles`, customer create on `/customers`, and customer edit on `/customers/[id]`; compatibility routes `/vehicles/new`, `/customers/new`, and `/customers/[id]/edit` remain. |
| Jalali dates / APIs / business behavior | No date utilities, route handlers, database schema, or business services intentionally changed for this redesign slice. Existing form API calls and validation are reused. |
| Remaining route migration | **Open implementation gap:** all other routes in the inventory above still rely mainly on legacy global CSS and have not been individually migrated to the Premium Indigo utility-based system. Common cost/payment sheets, transport create/edit workflows, table primitives, loading skeletons, confirmation dialogs, and route-level visual checks remain outstanding. |

### Premium Indigo Phase 2 implementation pass (23 November 2026)

This pass continues the approved migration but does **not** complete the application redesign. It retains the foundation and existing route behavior; verification and static implementation status are below.

| Route/scope | Status in this pass |
| --- | --- |
| Shared primitives | Added Tailwind `Table`, `DataTable`, `Select`, `DropdownMenu`, `AlertDialog`, `Tooltip`, `Tabs`, `Skeleton`, `EmptyState`, `FormField`, `SearchInput`, `StatusBadge`, `Pagination`, and inline accessible `Toast`. Radix Dialog remains the only new primitive dependency; no additional package was added. |
| `/vehicles` | Migrated page heading, search, result table, empty state, and pagination to shared Tailwind primitives. Existing service search, page size, create Sheet and direct `/vehicles/new` route remain. |
| `/customers` | Migrated heading, search, result table, type label, empty state, and pagination. Existing customer service, create Sheet, and direct create route remain. |
| `/login` | Migrated page and form layout to Tailwind and shared Button/Input while keeping the existing login API and redirect flow. |
| Application shell | Replaced legacy shell selectors with RTL Tailwind layout, active route state, responsive mobile drawer, keyboard focus, and preserved role-filtered navigation. Removed the now-unused shell CSS blocks. |
| `/`, `/vehicles/[id]`, `/vehicles/import`, `/customers/[id]` | Still rely on legacy screen selectors and require a focused migration/review. Import validation and history behavior are unchanged. |
| Direct-entry forms | `/vehicles/new`, `/customers/new`, and `/customers/[id]/edit` remain compatible, but still use their existing form styling rather than being independently redesigned as full routes. The create/edit Sheets reuse their existing form components. |
| Remaining product routes | Still rely on legacy styles to varying degrees: `/shipments`, `/shipments/new`, `/shipments/[id]`; `/voyages`, `/voyages/new`, `/voyages/[id]`; `/carrier-trips`, `/carrier-trips/new`, `/carrier-trips/[id]`; `/carriers`, `/carriers/new`, `/carriers/[id]`; `/clearance`, `/clearance/[id]`, `/clearance/settings`; `/cost-categories`; `/reports`, `/reports/finance`; `/sms`, `/sms/[id]`, `/sms/templates`; `/employees`, `/employees/new`, `/employees/[id]`. No vehicle cost, transport, clearance, SMS, or report workflow was converted to a modal in this pass. |
| Simple form candidates identified | SMS template creation and cost-category add/edit are compact forms suitable for Dialog/Sheet review. Vehicle cost entry/payment is frequent and may suit a Sheet if the ledger summary stays visible. Carrier, voyage, and carrier-trip creation have more fields and remain full-page until a usability review confirms a modal can show the whole form without crowding. None of these workflows was changed in this pass; existing routes remain available. |
| Browser review | Not performed. Desktop/mobile layout and keyboard walkthrough remain outstanding. |

**Checks performed for this pass:** TypeScript and full ESLint completed successfully after the final shell edits. The first Vitest run had one failure because two responsive nav copies shared a landmark in jsdom; the sidebar was consolidated and the full suite then passed (22 files, 75 tests). The final production build completed successfully and generated all 40 static pages. Scoped `git diff --check` completed with no whitespace errors; Git emitted only line-ending warnings for modified files. No API contracts, authorization checks, business services, Prisma schema, migrations, or production records were intentionally changed.

### Premium Indigo Phase 3 implementation pass (23 November 2026)

| Route/scope | Status in this pass |
| --- | --- |
| `/` dashboard | Reworked operational overview spacing, responsive KPI cards, explicit vehicle/case units, dashboard skeleton loading, shipment list primary action, and status distribution presentation. Existing report service, filters/tabs, status summaries, overdue attention links, and pagination behavior remain. |
| `/vehicles/[id]` | Migrated to Tailwind and shared Card/StatusBadge. VIN remains visible with existing copy control; vehicle metadata, customer assignment/history, shipment/transport/clearance progress, clearance action, and costs remain. |
| `/vehicles/import` | Migrated to shared Card/Button/Input/StatusBadge/Table. Added explicit template and file limit instructions, readable row validation, responsive preview table, confirmation/receipt/error feedback, and import history cards. Existing preview, confirm, cookie, history, and server validation APIs remain. |
| `/vehicles/new` | Migrated the direct-entry page shell and shared vehicle form to responsive Tailwind controls. Existing React Hook Form/Zod validation and create API call remain; same component is used by the vehicle create Sheet. |
| `/customers/[id]` | Migrated to Tailwind Card/Badge/EmptyState and responsive relationship rows. Contact/identity information, related vehicle links, relationship state, shipment status and clearance status remain. Existing edit Sheet remains available. |
| `/customers/new`, `/customers/[id]/edit` | Migrated direct-entry page shells and shared customer form to Tailwind controls. Same form remains shared with customer create/edit Sheets; create/patch API behavior and existing fields are retained. |
| Shared UI / motion | Reused shared Card, Button, Input, Table, StatusBadge, EmptyState, Dialog/Sheet, and existing page/overlay motion foundation. Existing reduced-motion handling remains in the shared motion primitive and CSS. |
| Legacy CSS | Removed only the confirmed-unused `.import-workflow` and `.import-card` rules. Global legacy styles remain because other routes, notably reports and operational modules, still use them. |
| Modal workflows | Existing create vehicle Sheet, create customer Sheet, and customer edit Sheet continue to reuse the migrated form components. No duplicate form logic or new dialogs were introduced. Complex import remains a full page. |
| Remaining routes | Shipment, voyage, carrier-trip, carrier, clearance, cost-category, reports/finance, SMS, and employee routes remain outside this phaseâ€™s migration scope and continue to require future route-specific review. `/_not-found` remains framework-owned. |

**Verification performed in this pass:** `tsc --noEmit` passed. Full ESLint completed with exit code 0 and no diagnostics. `next build` completed successfully, generated all 40 static pages, and completed its TypeScript pass. Scoped `git diff --check` passed; Git emitted expected LF-to-CRLF warnings only. `vitest run` could not start: esbuild reported access denied reading the parent directory while resolving `vitest.config.ts`; no test assertions ran. Browser verification was not performed, so desktop/mobile visual layout and keyboard walkthrough remain unverified. No Prisma schema, migration, database record, API contract, authentication/authorization, shipment rule, or financial calculation was changed intentionally.

**OPEN DECISIONS / verification gaps:** no new product decision was required for this UI migration. Existing OPEN DECISIONS in the source specifications remain. Automated unit/API test results and browser/staff visual acceptance remain outstanding.

### Audit classifications

- Tailwind utility styling and shared primitives: new `components/ui/*` primitives and the three new Sheet triggers; the rest of the application continues to use a mix of legacy CSS classes and minimal utility styling.
- Motion: `components/ui/dialog.tsx` and `components/ui/motion-content.tsx` only.
- Legacy CSS: `app/globals.css` remains extensive (751 lines); vehicle, customer, transport, shipment, customs, cost, report, SMS, employee, login, import, and dashboard screens continue to depend on its selectors.
- Full pages remain appropriate for shipment, voyage, carrier-trip, clearance, and report details. Simple add/edit workflows on carriers, trips, voyages, employees, cost categories, SMS templates, and vehicle costs still require route navigation or inline panels and need product-by-product review.

### Verification status

### Premium Indigo Phase 4 implementation pass (23 November 2026)

The source audit found the Phase 2 checklist claims did not match the actual components: shipment, voyage, carrier-trip, and clearance renderers still relied on legacy class selectors, and transport create forms were full-page forms. This pass migrated the actual shared renderers; completed Phase 3 vehicle/customer/dashboard/import screens were not rebuilt.

| Route/scope | Phase 4 result |
| --- | --- |
| `/shipments`, `/shipments/[id]` | Shared operational list and detail components now use responsive Indigo tables/cards, searchable VIN-first case rows, semantic status badges, assignment and shipment history sections, Jalali controls, and existing operational actions. Existing shipment APIs/transitions remain. |
| `/shipments/new` | Shared create form now uses Tailwind controls and the Jalali date picker; validation and API call are reused. Direct-entry route remains. |
| `/voyages`, `/voyages/[id]` | Shared list/detail components now use Indigo tables/cards, vessel and route summary, status/milestone information, manifest, vehicle assignment Sheet, and existing loading action with AlertDialog confirmation. |
| `/voyages/new` | Full-page responsive form using shared Tailwind controls and Jalali date-only inputs. |
| `/carrier-trips`, `/carrier-trips/[id]` | Shared list/detail components now use Indigo tables/cards, destination, carrier/capacity, Jalali actual milestones, assignment Sheet, manifest and parking information. Existing API behavior remains. |
| `/carrier-trips/new` | Full-page responsive form using shared controls and Jalali dates; route and create API remain. |
| `/carriers`, `/carriers/[id]`, `/carriers/new` | Indigo searchable list/table, carrier relationship detail, responsive direct-entry form, status badge, and existing contact/capacity fields. No edit API/workflow was present in the source. |
| `/clearance`, `/clearance/[id]`, `/clearance/settings` | Indigo process/eligible-case tables, semantic process/step badges, responsive step progression, linked vehicle/shipment context, activity history and responsive settings/forms. Existing step guards and API transitions remain. |
| Shared components | Reused `Card`, `Button`, `Input`, `Table`, `StatusBadge`, `EmptyState`, `SearchInput`, `Dialog`, `AlertDialog`, and `JalaliDatePicker`. Compact voyage and trip assignment search uses Sheet; voyage loading and shipment closure use AlertDialog. Complex shipment, voyage, trip, and clearance management remains on dedicated pages. |
| Legacy CSS | No operational global selectors were removed because the same selectors are still consumed by unconverted transport actions/forms and other screens. Operational page shells, lists, and detail cards migrated here now use Tailwind utility classes. |
| Remaining product routes | `/cost-categories`, `/reports`, `/reports/finance`, `/sms`, `/sms/[id]`, `/sms/templates`, `/employees`, `/employees/new`, `/employees/[id]` remain outside Phase 4. Other previously completed Phase 3 routes remain as documented. `/_not-found` remains framework-owned. |

**Verification performed:** `npm.cmd run typecheck` passed. `npm.cmd run lint` exited 0 with one unused `Textarea` warning in this pass; that unused import was removed afterward, but ESLint was not rerun after the removal. `npm.cmd run build` passed and generated all 40 pages. Sandboxed Vitest startup failed with esbuild `Cannot read directory "..": Access is denied` while resolving `vitest.config.ts`; the authorized elevated retry started normally and completed with 21/22 files and 74/75 tests passing. The failing existing vehicle-import UI test threw `RangeError: Invalid time value` in `components/vehicles/vehicle-import.tsx` while rendering its history, then could not find `cars.xlsx`; no test was changed. Scoped `git diff --check` for Phase 4 files passed with LF-to-CRLF notices only. No browser tooling was used, so desktop/mobile visual verification was not performed. No Prisma schema/migration, API contract, authorization, or operational transition logic was intentionally changed.

**OPEN DECISIONS / gaps:** no new product rule decision was required. Manual browser and keyboard review remains outstanding. Carrier edit is not listed because the source has no edit workflow/API; compact create forms for voyages/trips were not moved to Sheets because of their multi-field layouts, while direct-entry compatibility was expressly required. Cost, reports, SMS, and employee route migrations remain open.

### Premium Indigo Phase 5 implementation pass (23 November 2026)

| Route/scope | Phase 5 result |
| --- | --- |
| `/vehicles/[id]` financial ledger | Cost create/edit and payment forms now open in responsive Sheets. The existing exact decimal formatting, per-currency totals/balances, payment status, immutable payment submission/idempotency key, audit reason/history, CSV export, Jalali dates, API calls, and validation are retained. |
| `/cost-categories` | Add/edit forms use the shared Sheet primitive; category state and active/inactive visibility remain explicit. |
| `/reports`, `/reports/finance` | Existing live operational and finance data, Jalali filters, event semantics, exports, decimal strings, pagination, and calculations remain. Finance and report headers, filters, KPI surfaces, tables, and pagination now use responsive Indigo utilities; existing operational visualizations are retained. |
| `/sms`, `/sms/[id]`, `/sms/templates` | SMS event list now uses Tailwind cards/tables/status badges, responsive search and filters, and explicit queued-not-sent status. Template creation uses a Sheet; activation remains the existing explicit action. Event detail remains the existing route and behavior. No provider call, send, or retry was introduced. |
| `/employees`, `/employees/new`, `/employees/[id]` | Employee list/search/table and direct create page use responsive Tailwind utilities and shared primitives. Existing create/edit/password reset forms, authentication, ADMIN route guard, roles, and APIs remain. Direct entry routes are preserved. |
| Vehicle import regression | The test fixture omitted required `createdAt`; import history rendering now falls back safely for invalid/missing timestamps, and the test fixture includes a canonical timestamp. The preview fixture uses a stable valid VIN in the E2E test and derives headers from the downloadable template. No production VIN/date validation was weakened. |
| Shared components | Reused Button, Card, Dialog/Sheet, EmptyState, Input, Select, StatusBadge, and Table primitives. No new dependencies were introduced. |
| Legacy CSS | No additional legacy selector blocks were removed: report and employee detail routes plus SMS detail still consume legacy selectors, and broad CSS deletion would risk those remaining screens. Migrated Phase 5 roots/components use Tailwind classes. |
| Remaining unmigrated routes | `/login` route interaction, `/vehicles/new`/`/customers/new` and customer edit direct-entry visual details, `/sms/[id]`, and employee detail/form component internals retain some legacy classes; the `/` and operational routes are marked migrated in earlier passes. `/_not-found` remains framework-owned. Overall redesign is not complete. |
| Browser verification | Not performed; no browser session was available. Desktop/mobile appearance, keyboard traversal, and contrast remain unverified. |

**Verification performed for Phase 5:** TypeScript passed; full ESLint passed; full Vitest passed (22 files, 75 tests); production build passed and generated all 40 pages; scoped `git diff --check` passed with only LF/CRLF warnings. Playwright vehicle-import E2E was not verified because its authenticated environment waits on web-server startup; no SMS was sent. No API contracts, authorization, database schema/migrations, financial calculations, authentication rules, or transport/clearance behavior were changed intentionally.

**OPEN DECISIONS / gaps:** no new product decision is required. Existing cost category/currency precision, SMS wording/provider, and other specification OPEN DECISIONS remain unchanged. Browser/device review and the listed remaining user-facing routes must be addressed before claiming complete redesign coverage.

Do not mark the overall application redesign complete until remaining routes are migrated and reviewed.

### Premium Indigo Phase 6 implementation pass (23 November 2026)

Phase 6 closes the source-level migration gaps identified in Phase 5. Browser verification is recorded separately and was not inferred from code review.

| Route/scope | Implementation status | Automated verification | Browser verification |
| --- | --- | --- | --- |
| `/sms/[id]` | Implemented with responsive Indigo header, metadata cards, message snapshot, semantic status and readable wrapped content. Existing event service, route auth, links, status data and no-send behavior remain. | Pending final checks | Not verified |
| `/employees/[id]` | Implemented with Tailwind detail header and form internals. Existing `requireAdmin`, fields, self-deactivation guard, PATCH/password APIs, validation, busy/error/success feedback remain. | Pending final checks | Not verified |
| `/employees/new` | Implemented using responsive Tailwind employee fields and controls. Existing admin guard, POST API, validation and redirect remain. | Pending final checks | Not verified |
| `/vehicles/new`, `/customers/new`, `/customers/[id]/edit` | Previously migrated direct-entry page shells and shared form internals remain Tailwind based; React Hook Form/Zod and customer API behavior remain. | Pending final checks | Not verified |
| Modal workflows | Existing vehicle/customer/cost/category/SMS-template Dialog and Sheet workflows remain. This pass introduces no new modal behavior; automated checks cover existing workflows only to the extent of the repository suite. | Pending final checks | Not verified: focus/keyboard, responsive sizing, and RTL interaction require browser review |
| Legacy CSS | Removed now-unused employee form, reset-form, and profile-summary rules. Search confirms employee detail/form routes no longer consume their corresponding class selectors. Other global rules remain where used by operational and report modules. | Static usage search; pending final checks | Not verified |
| All other user-facing routes | Status remains as in preceding phase entries: previously migrated routes have Tailwind/shared UI implementations; dynamic layouts and operational forms remain as previously documented. `/_not-found` is framework-owned. | Pending full suite | Not verified |

**Route inventory:** 33 product page routes plus framework-owned `/_not-found`, as counted by the App Router source inventory. The final automated verification outcomes are recorded in the Phase 6 completion report/working session; a passed build or static class review does not count as browser verification. No API contract, authentication rule, Prisma schema/migration, business logic, or production data was changed.

### Phase 7 browser QA and final audit (23 November 2026)

#### Status summary

| Gate | Result | Evidence |
| --- | --- | --- |
| Code migration completed | **Completed before Phase 7** | Phase 1–6 implementation entries above describe route and component work. Phase 7 made no speculative UI changes because no authenticated browser QA environment was available. |
| Automated verification passed | **Yes** | `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`, and scoped `git diff --check` completed successfully. The build generated all 40 static pages. Vitest passed 22 files and 75 tests. |
| Browser executable available | **Yes, local Chrome fallback** | Playwright 1.65.1's managed Chromium was absent at `%LOCALAPPDATA%\ms-playwright\chromium-1255\chrome-win64\chrome.exe`. `npx.cmd playwright install chromium` produced no output and did not complete in this environment, so it was stopped. Installed Chrome 157.0.8103.78 at `C:\Program Files (x86)\Google\Chrome\Application\chrome.exe` launched successfully through Playwright and loaded a page. `playwright.config.ts` uses that local executable by default; `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can override it. No system security setting was changed. |
| Browser QA blocked | **Yes** | No authenticated browser session/test account was provided. `.env` contains `DATABASE_URL` and `DIRECT_URL` only; no E2E username/password or isolated test database is configured. Authenticated workflows and operational routes were not tested. No records were created or modified, and no SMS was sent. |
| Browser tooling issue | **Playwright test discovery** | `npx.cmd playwright test --list` fails while loading `e2e/sms-history.spec.ts`: the test imports `generated/prisma/client.ts`, whose `import.meta` is rejected by the E2E loader as CommonJS. The QA suite did not run. |
| Vitest environment fix | **Resolved** | The default Vitest config bundler failed before tests ran because esbuild's Windows resolver returned `Cannot read directory "..": Access is denied` for the project config, despite direct file reads and esbuild transforms working. Vitest 3.2.7's `configLoader: "runner"` avoids that resolver path. With this setting, the complete suite passed. |

#### Browser QA coverage

Requested inventory: 33 product routes (the 34th App Router page is framework-owned `/_not-found`). Requested viewports: 375px, 768px, 1024px, and 1440px. The installed local Chrome browser was launched successfully for an isolated page-load check, but the 33-route/four-viewport QA matrix was **not completed**: routes tested for acceptance **0/33**, viewports tested for acceptance **0/4**, and interactive workflows verified **0**. No authenticated test account or confirmed isolated database was available. No records were created or modified, and no SMS was sent. Visual consistency, RTL alignment, responsive behavior, navigation, tables, filters, dialogs/sheets, validation, keyboard/focus behavior, Jalali controls, loading/empty/error states, and reduced motion remain unverified. No browser-confirmed UI defects were found or fixed.

#### Remaining defects and checks

- **Browser verification blocked:** provide authenticated E2E credentials and confirm a dedicated isolated test database, then run the full 33-route × four-viewport matrix and requested interaction/accessibility workflows. Playwright currently falls back to the installed local Chrome browser.
- **Playwright suite blocked:** resolve the `import.meta` E2E collection failure in `e2e/sms-history.spec.ts` before relying on automated browser tests.
- **Automated verification passed:** TypeScript, ESLint, Vitest (22 files/75 tests), production build, and scoped diff whitespace check passed in this Phase 7 recovery run.
- **Remaining defects:** unknown until browser QA runs; none confirmed in this pass.
- **OPEN DECISIONs:** no new product decision was introduced. Existing specification decisions remain as recorded in their source specs.
- **Phase 7 status:** not complete. Browser QA remains outstanding; passing automated checks do not substitute for the requested browser matrix and workflow verification.

### Full presentation rebuild implementation criteria (24 November 2026)

The project owner authorized a complete reconstruction of the presentation layer across the application. Continue the approved Premium Indigo Minimal direction: Vazirmatn, Persian RTL, slate surfaces, indigo accents, accessible local shadcn/ui-style primitives, and reduced-motion-aware transitions. This supersedes the earlier “code migration completed” statement as the acceptance target; the Phase 7 browser gate remains applicable.

#### Acceptance criteria

- Rebuild product-facing page composition and shared UI presentation for login, the 33 product page routes, shared navigation/layout, and framework not-found styling.
- Replace legacy screen-specific global CSS and presentation markup with the shared design system. Keep global CSS limited to resets, tokens, typography, and accessibility/reduced-motion foundations.
- Preserve every route, workflow step and interaction path, form field and validation, state transition, permission check, API request/response, persistence operation, and customer SMS wording. Persian staff-facing labels and helper copy may be clarified without changing action semantics.
- Preserve the existing dependency set and local component ownership; do not change database schema, migrations, services, API contracts, or authorization.
- Maintain responsive behavior at 375, 768, 1024, and 1440 px; ensure RTL reading/layout order, accessible labels, keyboard operation, visible focus, semantic status text, and reduced-motion support.
- Audit each route and its applicable loading, empty, success, error, and restricted states; browser acceptance must cover core existing workflows without using production data.

#### Test and acceptance mapping

- Shared primitives and form-control semantics: UI component tests.
- Existing state, validation, authorization, API, and workflow behavior: retain and run existing unit/component/API tests; add regression coverage where presentation migration changes a tested interaction.
- Route coverage: 33 product routes plus login and framework fallback in the route checklist; do not infer coverage from shared components alone.
- Responsive/accessibility acceptance: authenticated browser review across all four listed widths, including keyboard/focus and existing dialog/Sheet/date-picker interactions, against an isolated test database.
- Completion checks: typecheck, lint, full unit suite, production build, route/style audit, and scoped diff review. Browser acceptance remains open until an authenticated isolated environment is available.

### Owner-requested simplification update (4 December 2026)

- `/vehicles/import` is the primary registration action in navigation and on the vehicle list; individual registration is a secondary action.
- `/voyages` pages remain in source for retained historical relations but are inaccessible through the feature guard. The legacy `/api/voyages` API remains disabled even if its old environment flag is set. Vessel shipments are the active sea workflow.
- SMS pages return not-found and authenticated SMS event/template APIs return 410. SMS navigation has been removed and status transitions do not enqueue events.
- The two `jsx-a11y/role-has-required-aria-props` warnings in `components/reports/public-record-filter.tsx` are fixed with combobox controls and selected-state semantics.
- Automated checks pass as recorded in the completion report. Browser/device, keyboard, and staff acceptance remain for the project owner to perform.

### Operational UX changes (25 November 2026)

This addendum records approved workflow changes implemented after the presentation rebuild criteria above. Those earlier entries are historical; the current state is:

- Vehicle and customer create/edit, employee create, transport create/edit, and clearance-step create/edit use shared responsive dialogs. Existing direct create routes remain available as compatibility fallbacks.
- Transport forms select eligible vehicles/carriers through searchable paginated selectors and submit internal IDs. Voyage and carrier identifiers are generated transactionally from database-backed counters.
- New vehicle intake preserves arbitrary chassis strings. Excel import extracts the final six displayed characters and skips only exact duplicates within the current batch; values repeated in another batch remain importable. See the 6 December 2026 owner direction in the [vehicle Excel import specification](vehicle-excel-import.md).
- Lists expose shared edit/delete actions. Destructive deletion is ADMIN-only, confirmation-gated, dependency-restricted, and records an attributed deletion snapshot. Protected workflow/history data uses its existing edit, deactivation, or versioning workflow.
- SMS templates expose Persian-labeled variable tokens that serialize to existing `{{variableName}}` placeholders. Sidebar navigation is grouped and independently scrollable with compact/expanded states and a fixed account/logout footer.
- Acceptance criteria and test mapping: [`vehicle-intake-and-operations-ux.md`](./vehicle-intake-and-operations-ux.md). Automated/browser verification status is recorded at implementation completion; authenticated browser acceptance remains subject to the environment described in the Phase 7 gate above.
