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

OPEN DECISION: The repository has no installed Jalali calendar UI dependency. Before adding one, verify its maintenance and compatibility with installed React 19 / Next.js 16 and use its documented conversion support; do not implement conversion mathematics locally. Preserve each existing endpoint's date wire format.
