# Administrative Tracking Links

## Requirements

- Authenticated employees can open `/tracking-links`; the page is independent of the public `/track/[token]` page.
- Show one row per customer with at least one vehicle currently assigned to that customer and at least one `OPEN` ShipmentCase. Eligibility is queried in the database through the current relationship and related case; closed cases and ended customer relationships do not qualify.
- Search by customer name and phone, and compute matching totals and pagination on the server. Phone input accepts Persian/Arabic digits and common separators. Use the shared search and pagination components and the customer list's 10-row page size.
- Each row displays the same tracking URL used on the customer detail page: the current browser origin followed by `/track/{existing-token}`. This supports HTTP and HTTPS without additional configuration.
- Successful copy announces `لینک رهگیری کپی شد`; unavailable or rejected clipboard access announces a Persian error.
- Closing a case removes a customer only when no currently assigned vehicle has another open case. Opening/reopening an eligible case restores visibility. These changes never delete or regenerate the customer token.
- Use Persian RTL layout, the shared design system, responsive table behavior, loading, and empty states.

## Acceptance criteria and regression tests

1. `lib/customers/tracking-links.test.ts` verifies database-level current-assignment and `OPEN` filtering, name and normalized-phone search, server-side pagination/count, a single customer result for multiple qualifying cases, and stable read-only token use.
2. Existing `lib/transport/handover-close.test.ts` and `lib/transport/reopen-case.test.ts` verify case closure and reopening transitions; the tracking-links query is evaluated from current database state on every page request.
3. `components/customers/tracking-link-copy.test.tsx` verifies full-URL copying, success feedback, and Persian clipboard-error feedback.
4. Authorized access, sidebar navigation, route loading/empty states, TypeScript, ESLint, and the full automated test suite are verified before completion.

## Migration

No schema change, database migration, or additional environment configuration is required.
