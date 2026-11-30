# Application Performance and Authentication Hardening

Status: Authorized for implementation.

## Goals

- Reduce avoidable development compilation, initial page load, production bundle, and client-side navigation costs without changing operational behavior or security boundaries.
- Diagnose the reported Windows Turbopack panic and HMR failure, determine whether application configuration or an upstream bundler defect triggers it, and choose the development bundler based on reproducible evidence.
- Apply the approved 4–12 character policy whenever an employee password is created or reset while preserving authentication for existing credentials.

## Requirements and acceptance criteria

1. Record comparable before/after medians for cold production build, representative development route compilation, HMR after repeated source edits, and production page loads. Use the same Windows host, installed dependency versions, routes, and procedure for each comparison.
2. Run data-backed route measurements and query profiling only against an isolated database populated with representative non-production records. Do not use the unverified configured Supabase database as a benchmark target.
3. Inspect the supplied panic log, Next.js/React/Node versions, dependency graph, Next configuration, cache behavior, and app/server HMR behavior. Preserve the log and reproduce through repeated edits and navigation.
4. Compare Turbopack and Webpack if the HMR failure reproduces. Use Webpack for development only when a reproducible Turbopack defect remains after application/configuration and cache checks; record its measured development performance cost and rationale. Cache clearing may be used diagnostically but is not accepted as the sole fix.
5. Profile route code splitting, client component boundaries, imports, navigation, data fetching, Prisma queries, caching, and duplicate requests. Apply only evidence-supported changes and retain existing authorization, data semantics, and business rules.
6. Deduplicate repeated session lookups made by the server layout and page guard within the same React server render request. Do not persist session results across requests; each request must observe revocation and expiry.
7. Newly created and reset employee passwords have a minimum length of 4 and maximum length of 12, inclusive. Frontend constraints, backend schemas, and Persian messages agree.
8. Login continues to accept pre-existing passwords longer than 12 characters. Argon2 hashing, the eight-failure/15-minute login throttle, session security, and authorization remain unchanged.
9. Document the increased guessing risk of the reduced minimum length and link relevant executable tests.
10. Verify regression tests, typecheck, ESLint, Prisma validation, and production build. Repeat source edits and navigation to verify the selected development bundler remains stable.

## Measurement method

- Measure one cold production build before and after the bundle changes; report the compile phase and total elapsed time separately.
- Record per-route first compile time, save-to-browser HMR update time across ten consecutive edits, representative navigation response time, and shared initial JavaScript bundle sizes where tooling exposes them.
- Measure representative authenticated dashboard, list, and detail pages against the isolated dataset. If that database is unavailable, report these page and query measurements as unverified rather than using the configured database.
- Treat performance success as comparable improvement with no regressions; this specification sets no absolute timing target.

## Test cases

- Password schema accepts 4 and 12 characters and rejects 3 and 13 for employee creation and password reset.
- Login schema accepts an existing password longer than 12 characters.
- Password reset revokes active sessions as before; account creation continues to hash with Argon2.
- Development smoke procedure edits server and client source files repeatedly, checks the browser receives each update, then navigates between routes and repeats edits without panic or stale output.
- Production build and route-load comparisons use the same isolated data, environment, and measurement procedure before and after changes.

## Security risks and controls

A four-character minimum makes weak or common passwords much easier to guess. Argon2 hashing protects stored credentials, and the current database-backed login throttle blocks a key after eight failures in a 15-minute window; both controls remain required but do not make a short password strong. Existing sessions, cookie settings, and authorization policy must not be weakened.

## Verification results

Environment: Windows, Node.js 24.22.1, Next.js 16.4.6, React/React DOM 19.3.1. Next.js accepts the installed React version, and its installed Node native dependencies include Node 24; no Next configuration customizations or barrel-export entrypoints were found. The `motion` dependency was used only by shared navigation/dialog animation components and has been removed; ExcelJS remains imported only by server-side export/import code, and Lucide imports remain named imports.

| Measurement | Before | After | Notes |
| --- | ---: | ---: | --- |
| Production build total | 249.7 s | 23.5 s | The final build reused Turbopack's warm cache, so this is not a cold-to-cold comparison. An earlier post-change build took 171.8 s (87 s compile); baseline compile was about 126 s. |
| Development HMR update | Not separately captured | 185 ms median | Ten client edits all applied. A second ten-edit run also passed and verified Next client navigation to `/login` and back without a document reload. |
| Webpack HMR control | — | 644 ms median | Ten edits passed; the complete browser probe took 43.2 s versus 11.5 s for the earlier Turbopack probe. Keep Turbopack as default; `npm run dev:webpack` is available as a fallback. |
| Production `/login` response | Not captured | 20 ms median | Six requests; first request was 423 ms. Unauthenticated `/` redirect median was 15 ms. |
| Authenticated production `/` dashboard | No isolated baseline | 38.5 ms median | Six requests against isolated PostgreSQL with 200 vehicles and 100 cases; first request 496 ms. |
| Authenticated production `/vehicles` | No isolated baseline | 23 ms median | Six requests against the same dataset; first request 68 ms. |
| Authenticated production vehicle detail | No isolated baseline | 44.5 ms median | Six requests; first request 246 ms. |
| Authenticated production shipment detail | No isolated baseline | 27.5 ms median | Six requests; first request 107 ms. |

On the first development restart, Next.js reported that it had deleted the Turbopack filesystem cache after a previously detected internal error. The supplied panic and this warning point to stale Turbopack task/cache state, not custom application bundler configuration. The error did not recur across twenty successful HMR edits after Next.js invalidated the cache. Next.js also repeatedly flagged the local `C:` workspace filesystem benchmark (244–449 ms) as slow; its cause was not isolated, so filesystem latency remains an environmental limitation.

Final checks: `npm.cmd test` passed 58 files/175 tests; `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run db:validate`, `npm.cmd run build`, and the production Playwright smoke test passed. An isolated PostgreSQL 17 cluster was created in the workspace, migrated, seeded with non-production records, and used for authenticated route timing; the configured Supabase database was not touched. The isolated cluster was stopped and its temporary data removed after measurement. No pre-change authenticated baseline was captured, so authenticated before/after route comparison and representative before/after query profiling remain unverified. The current root-route JavaScript manifest is 444,415 raw bytes (132,265 gzip); a comparable pre-change route-specific bundle measurement was not saved, so bundle-size reduction is unverified. Build timings are not cold-to-cold comparable because cache state differed.

## Open decisions

No product policy decisions remain open. The authenticated after-change timings are measured, but a comparable pre-change authenticated baseline and query profile remain open verification items.
