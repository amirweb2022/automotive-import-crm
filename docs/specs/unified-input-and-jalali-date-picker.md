# Unified Text Input and Jalali Date Picker

Status: Authorized for implementation against the current repository state.

## Requirements

- Extend the existing shared `Input`; do not introduce a second text-input primitive.
- Provide an accessible, interactive Persian RTL Jalali calendar for date-only values. The trigger uses the shared control appearance and the placeholder `انتخاب تاریخ`.
- Use ISO Gregorian `YYYY-MM-DD` as the canonical API and persistence value for staff-entered operational dates; show and select dates in the Persian Jalali calendar.
- Interpret legacy operational instants as their `Asia/Tehran` calendar date during migration. Do not change system-generated audit instants.
- Report and list filters serialize Jalali selections as ISO Gregorian `YYYY-MM-DD`; timestamp fields include the full selected `Asia/Tehran` calendar day using inclusive start/exclusive next-day boundaries.
- Filter edits remain draft values until `اعمال فیلتر` is activated. `حذف فیلترها` clears all filter values and restores default results.
- Remove time selection controls and date-time entry controls from operational workflows. Do not show a time control or time value inside the date picker.
- Migrate applicable text inputs and date-only fields in routes, forms, filters, Dialogs, and Sheets. Read-only date displays are not controls and remain unchanged.
- Retain the Premium Indigo Minimal tokens and existing Tailwind/shadcn-style primitives.

## Acceptance criteria

1. Shared Input preserves HTML attributes, controlled/uncontrolled behavior, and form registration; supports RTL by default, explicit LTR, adornments, disabled, read-only, and invalid states.
2. JalaliDatePicker supports Persian month/weekday labels, Saturday-first calendar, month/year navigation, selectable days, today/selected states, keyboard navigation, Escape, disabled dates, min/max bounds, optional clear, and closes after selection. It contains no time controls and does not rely on free-text date entry.
3. Date-only conversion uses maintained Jalali library APIs, preserves the field's established boundary format, and cannot shift a selected calendar day through timezone conversion.
4. Applicable inputs share 44px height, 10px radius, 12–14px horizontal padding, consistent label/error spacing, visible Indigo focus, hover, disabled and validation styling.
5. Operational date APIs, persistence, validation, history, filters, exports, and displays use date-only semantics. Audit timestamps remain timezone-aware instants and preserve their existing display semantics.
6. Tests cover calendar selection/clear/bounds/navigation/leap days, date-only conversion and migration boundaries, inclusive filters, and form submission.
7. No legacy date picker dependency or time-selection control remains. Run typecheck, lint, full Vitest, production build, Prisma validation, and scoped diff check; inspect responsive widths 375, 768, 1024, 1440px when browser access is available. Report unrelated failures separately.

## Migration notes

Audit all application routes and shared modules, including dashboard, vehicles, customers, shipments, voyages, transport, clearance, costs/payments, reports, SMS, and employees. Staff-entered operational values include incurred/paid dates, ETA, transport schedules/milestones, and handover date. System audit values such as created/updated/occurred/started/completed timestamps remain instants.

### Application migration checklist

- [x] Dashboard and filters - report date filters use the shared Jalali date-only picker and inclusive ISO date bounds; audit instant filters cover complete Tehran calendar days.
- [x] Vehicles — vehicle search and vehicle forms use the shared `Input`; VIN direction, validation, and form registration are preserved.
- [x] Customers — customer forms and customer relationship search use shared controls.
- [x] Shipment cases — shipment forms use the shared date-only picker for ETA, milestones, and handover.
- [x] Sea voyages — voyage forms use the shared date-only picker for schedules and milestones.
- [x] Land transport — transport forms use the shared date-only picker for schedules and milestones.
- [x] Customs clearance — clearance step, notes, and configuration text fields use shared controls.
- [x] Costs and payments — incurred and paid dates use the shared date-only picker.
- [x] Financial reports — date filters use ISO date-only bounds inclusive at both ends.
- [x] Operational reports — date filters use ISO date-only values and inclusive Tehran calendar days.
- [x] SMS management — event search and template forms use shared controls.
- [x] Employee management — employee text fields use shared controls; checkbox and select controls retain their semantics.

All operational date controls use the shared JalaliDatePicker and ISO Gregorian date values. Only system audit timestamps and non-date controls remain outside this date-only contract.
