# Unified Text Input and Jalali Date Picker

Status: Authorized for implementation against the current repository state.

## Requirements

- Extend the existing shared `Input`; do not introduce a second text-input primitive.
- Provide an accessible, interactive Persian RTL Jalali calendar for date-only values. The trigger uses the shared control appearance and the placeholder `انتخاب تاریخ`.
- Preserve API payloads, persistence formats, validation, business rules, and timezone-aware date-time flows. Date-time fields must remain date-time controls.
- Migrate applicable text inputs and date-only fields in routes, forms, filters, Dialogs, and Sheets. Read-only date displays are not controls and remain unchanged.
- Retain the Premium Indigo Minimal tokens and existing Tailwind/shadcn-style primitives.

## Acceptance criteria

1. Shared Input preserves HTML attributes, controlled/uncontrolled behavior, and form registration; supports RTL by default, explicit LTR, adornments, disabled, read-only, and invalid states.
2. JalaliDatePicker supports Persian month/weekday labels, Saturday-first calendar, month/year navigation, selectable days, today/selected states, keyboard navigation, Escape, disabled dates, min/max bounds, optional clear, and closes after selection. It contains no time controls and does not rely on free-text date entry.
3. Date-only conversion uses maintained Jalali library APIs, preserves the field's established boundary format, and cannot shift a selected calendar day through timezone conversion.
4. Applicable inputs share 44px height, 10px radius, 12–14px horizontal padding, consistent label/error spacing, visible Indigo focus, hover, disabled and validation styling.
5. Date-time fields and read-only date displays retain their current behavior. No API, schema, validation, authorization, or business-logic changes are introduced.
6. Tests cover Input behavior, calendar selection/clear/bounds/navigation/leap days, conversion boundaries, and form submission.
7. Run typecheck, lint, full Vitest, production build, and scoped diff check; inspect responsive widths 375, 768, 1024, 1440px when browser access is available. Report unrelated failures separately.

## Migration notes

Audit all application routes and shared modules, including dashboard, vehicles, customers, shipments, voyages, transport, clearance, costs/payments, reports, SMS, and employees. Keep instant-valued controls such as incurred/paid timestamps, ETA, transport milestones, and instant report filters on the existing date-time picker.

### Application migration checklist

- [x] Dashboard and filters — report text filters use the shared `Input`; ISO instant filters retain their existing instant format and control behavior.
- [x] Vehicles — vehicle search and vehicle forms use the shared `Input`; VIN direction, validation, and form registration are preserved.
- [x] Customers — customer forms and customer relationship search use shared controls.
- [x] Shipment cases — shipment forms and case search use shared controls; ETA and other milestones remain date-time values.
- [x] Sea voyages — voyage forms and manifest search use shared controls; schedule fields remain date-time values.
- [x] Land transport — transport forms and assignment search use shared controls; milestones and ETA remain date-time values.
- [x] Customs clearance — clearance step, notes, and configuration text fields use shared controls.
- [x] Costs and payments — financial text/numeric fields use shared controls; incurred and paid timestamps remain date-time values.
- [x] Financial reports — VIN and report filters use shared controls; from/to filters remain timestamp filters.
- [x] Operational reports — report text filters use shared controls; from/to ISO filters remain timestamp filters.
- [x] SMS management — event search and template forms use shared controls.
- [x] Employee management — employee text fields use shared controls; checkbox and select controls retain their semantics.

Date-only migration result: no applicable date-only selection fields were present in application routes or reusable forms at the time of this migration. The JalaliDatePicker remains available as the shared control for future date-only fields. Existing date-time controls, read-only date displays, file upload, checkbox, and hidden payload inputs are intentional exceptions.

OPEN DECISION: Confirm whether any future operational field should be modeled as a date-only value instead of an instant. Preserve each existing endpoint's date wire format; do not convert timestamp fields to date-only values as part of this migration.
