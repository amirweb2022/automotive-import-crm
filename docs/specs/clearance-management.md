# Clearance Management Specification

Scope: Phase 4 company-managed customs clearance (PRD P4-08). No GitHub Issue identifier or approved Phase 4 specification was present in the supplied repository/session; this document records acceptance criteria grounded in the request and the existing PRD.

## Acceptance criteria

1. Only an `OPEN` ShipmentCase in `ARRIVED_BEHIND_FENCE` with `COMPANY` clearance responsibility and no existing clearance process can start a clearance process. Customer-responsible cases never show the start action and remain at `ARRIVED_BEHIND_FENCE` through handover and closure.
2. Starting clearance snapshots active step definition names, descriptions, order, and required flags, attributes the actor, and transitions through the existing `transportService.transitionInTransaction` service to `IN_CLEARANCE` atomically.
3. A unique process per ShipmentCase prevents duplicates. Process and step mutations lock the process row, reject completed processes, and write actor/time history in the same transaction.
4. Step completion requires a recorded start. Final completion requires every required snapshot step to have started and completed, then records completion and transitions to `CLEARED` atomically.
5. Step definition management is ADMIN-only. Employee access is authenticated. Definition edits affect newly created processes only.
6. Persian RTL pages expose searchable process list, eligible start action, progress, step actions, final completion, and history. ShipmentCase and vehicle pages link to process status. Customer displays status only through existing vehicle/case relationships.
7. The standalone PostgreSQL migration contains clearance tables, uniqueness, indexes, and foreign keys. Schema deployment is performed manually with the reviewed SQL migration.

## Open decisions

- **OPEN DECISION:** The request does not specify an initial set of clearance steps. Definitions are configurable and the database starts empty; administrators must create the approved checklist before operational use.
- **OPEN DECISION:** The request says employees can update “assigned” steps but does not define assignment per step or whether unassigned employees can act. Implementation treats the process assignee as informational and allows any authenticated employee to mutate steps, matching PRD-wide staff access until a narrower permission rule is approved.
- **OPEN DECISION:** “Problem reporting” has no distinct category or lifecycle semantics. Current implementation records notes and audited note updates.
- **OPEN DECISION:** The requested UI for editing and creating step definitions and process assignment/notes is not fully specified. API supports those changes; settings page lists definitions, and the detail page displays process data.

## Related checks

- Unit/service acceptance: eligible/ineligible start by responsibility, lifecycle, status, and existing process; unique process; snapshot behavior; step start-before-complete; required-step completion guard; immutable completed process; actor attribution; and atomic status/history writes. See `lib/clearance/rules.test.ts`.
- API acceptance: authenticated access, ADMIN-only definition writes, Zod validation and error response shape.
- UI acceptance: Persian RTL search/filter, company-only start clearance action, customer-managed handover/closure without clearance process, step checklist, completion confirmation, activity history, and case/vehicle/customer status links.
- These checks were not run for this implementation because the request explicitly prohibits test and typecheck commands.
