# Persian UI Localization Audit

## Scope

Audit user-visible text across application pages and shared components, including transport details, forms, validation feedback, dialogs, tables, status labels, and destination selectors. Technical identifiers, API payloads, enum/database values, and business rules are unchanged.

## Requirements and acceptance criteria

1. Persian UI text is valid UTF-8 and contains no mojibake replacement sequences in live application source.
2. User-visible transport details headings, labels, statuses, confirmations, errors, and empty states are Persian and use RTL layout.
3. Known destination codes are displayed with Persian names in selectors and transport detail views; submitted and stored values remain the existing English codes.
4. Operational status and lifecycle values continue to map to Persian labels without changing their source values.
5. Validation, authentication, permission, network, API, and business-rule errors shown to staff are understandable Persian messages. Technical exception details remain in server logs and are not sent to users.
6. Failed requests retain entered form values and show an inline error or an error toast; a failed action cannot silently appear successful.
7. Relevant UI tests, typecheck, lint, and production build pass.

## Acceptance checks

- `components/transport/transport-details.test.tsx` verifies the canonical transport status label mapping.
- UTF-8/mojibake source scan over `app`, `components`, `lib`, and `public` returns no live-source matches.
- `npm test -- --run`, `npm run typecheck`, `npm run lint`, and `npm run build`.

## Open decisions

None for this audit. Known destination codes are translated only at presentation boundaries.
