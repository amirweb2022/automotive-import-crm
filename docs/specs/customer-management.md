# Customer Management and Vehicle Relationships

Issue: Phase 3 — Customer Management and Vehicle Ownership (requested scope; no GitHub issue ID supplied).

## Requirements

- Customers are individuals or companies with common contact fields and optional type-specific identifiers.
- Phone values are normalized to E.164-like digits with a leading plus; Persian and Arabic numerals are converted to ASCII. National identifiers are optional and unique only when provided within a customer type.
- Duplicate prevention uses normalized phone, and type plus national identifier when supplied. A matching identity rejects creation rather than merging customer records.
- Vehicle customer assignment is independent of legal ownership and ShipmentCase lifecycle. Vehicles can be unassigned. A vehicle retains all prior customer relationships and has at most one current relationship.
- Relationship changes are attributed to the authenticated employee, serialized per vehicle, and persisted atomically. Repeating assignment to the same current customer is idempotent.
- Customer records with relationships cannot be deleted. This phase exposes no delete operation.
- Authenticated staff can create, read, search, paginate, and edit customers. Related vehicle lists show links and current ShipmentCase status when present.
- ShipmentCase details show the vehicle's current customer as a live relation; customer data is not copied onto the case.
- Manual vehicle intake can create a customer inline through the same duplicate checks as standalone customer creation. The new customer, vehicle, and active customer relationship are one transaction and attribute the relationship to the authenticated employee.
- Excel import groups rows by customer name when phone numbers are missing. Before confirmation, staff must select an exact-name existing customer candidate or explicitly choose to create one customer for the group. All rows in that group share the selection; choices are validated against preview candidates and retained in row data for recovery.
- Customer detail allows staff to select one or more vehicle cards that have a current relationship with that customer and an open shipment case. Select all affects only eligible cards; historical relationships and vehicles without an open case remain unselectable.
- A selected-vehicle status request identifies vehicles, not shipment case IDs. The server revalidates every selected vehicle's customer relationship and open case inside one transaction; an invalid selection rolls back the entire request. Unselected cases are never updated.
- Status updates use the existing canonical status and clearance rules and append the existing actor-attributed status history. Vehicles already at the requested status are successful no-ops and do not receive duplicate history entries.
- The selection UI provides select-all, clear-selection, selected count, keyboard-accessible card selection, disabled submission for an empty selection, loading state, Persian feedback, and refreshes details after success.

## Acceptance criteria

1. Individual and company payloads validate; unsupported type-specific fields are rejected and optional identifiers are accepted.
2. Phone normalization is consistent for Persian/Arabic digits and common separators. Duplicate phone/identity values return a conflict.
3. Customer APIs require the existing session, return consistent JSON errors, and paginate/search results.
4. A vehicle has at most one active customer relationship enforced by PostgreSQL partial unique index; its history is retained.
5. Assignment/change locks the vehicle row, validates both records, closes the current relationship, and inserts the new relationship in one Prisma transaction.
6. Repeating assignment to the current customer creates no duplicate record; vehicles may remain unassigned.
7. Customer list/create/detail/edit pages support Persian RTL; detail includes related vehicles and status links.
8. Vehicle detail supports searchable assignment, displays contact and full relationship history. ShipmentCase detail shows current customer link.
9. Vehicle chassis values are unrestricted strings and remain non-unique. Excel extraction and within-batch duplicate handling follow the [vehicle Excel import specification](vehicle-excel-import.md). ShipmentCase lifecycle behavior is unchanged.
10. Excel rows with an identical customer name and no phone require a customer resolution before import; all rows in that name group use the same customer. See `components/vehicles/vehicle-import.test.tsx` and `lib/vehicles/excel-confirm.test.ts`.
11. Customer detail supports selecting/deselecting individual eligible cards and all eligible cards, displays the selected count, and never submits historical or case-less vehicles.
12. A status request updates only selected vehicles, validates customer ownership and open cases transactionally, preserves unselected statuses and append-only history, rejects unauthorized submissions, and rolls back the full selection on stale or invalid membership.
13. Retrying a status request for a case already at the requested status creates no duplicate status history.

## Checks

- Relevant tests: customer validation/service/API and ownership transaction tests; `components/customers/customer-bulk-status.test.tsx`; `app/api/customers/[id]/status/route.test.ts`; selective bulk behavior in `lib/transport/service.pg.test.ts`; UI tests for customer CRUD and vehicle assignment; regression tests for vehicle and ShipmentCase details.
- Historical migration note: schema changes are now represented by the standalone SQL files under `database/migrations`; do not use Prisma commands or `DATABASE_URL`.

## OPEN DECISIONS

- No linked GitHub Issue ID was supplied; use the requested Phase 3 scope as the implementation authority for this turn.
- Customer national identifiers are scoped by customer type because individual and company identifiers are different namespaces; phone uniqueness is global.
- Phone normalization accepts international numbers and Iranian domestic `0...` values (converted to `+98...`); other country-specific rules may need refinement.
