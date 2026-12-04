# Supabase to Liara data transfer

**Not authorized for execution.** The owner has directed that Liara remain independent and that no Supabase records be transferred. This document is retained as a technical reference only. Do not run the commands below unless the owner separately authorizes a transfer.

This procedure is separate from `database/migrations/001_initial_schema.sql`. The schema migration contains no customer or operational records. Never run either command against a production database without the owner's explicit operational change window and a tested backup. The application agent does not execute these commands.

## Verified state

- The existing Supabase database is PostgreSQL 17.12 and the Liara target is PostgreSQL 18.7.
- The Supabase public schema contains the 38 application tables plus `_prisma_migrations`. Excluding Prisma metadata, application tables, columns, enum values, primary/foreign/check constraints, and trigger/function definitions match the Liara schema created from `001_initial_schema.sql`. Three equivalent index definitions have different names between Supabase and the unified migration; their indexed columns and predicates match.
- The Liara target has the existing active administrator account and no cost categories or clearance step definitions. Temporary verification rows were removed after testing. No Supabase records were copied. The Prisma history table is deliberately not part of the target schema.
- The application agent performed catalog reads in read-only transactions only. No records were copied and no schema was changed during verification.

## Preconditions

1. Make and verify a restorable backup of Supabase. Pause application writes for a consistent cutover.
2. Store source and target URIs in a protected secret manager or `.pgpass`; do not place values in shell history, tickets, logs, or repository files.
3. Confirm the target is the already migrated Liara database. **Do not rerun `001_initial_schema.sql`**; do not use `--clean`, `--create`, or any reset option.
4. Use PostgreSQL 18 `pg_dump`/`pg_restore` clients (newer than the PostgreSQL 17.12 source and matching the PostgreSQL 18.7 target). Confirm both endpoints are reachable from the operator's machine.

## Transfer existing rows

Set `SOURCE_DB_URI` and `TARGET_DB_URI` only in the current secure shell environment (or use `.pgpass`/a secrets manager). Review the dump's table list before restore; it must contain only application tables and sequences, with no `_prisma_migrations`. The commands export from Supabase and restore into the already-created Liara schema. `pg_dump` does not modify Supabase; `pg_restore` writes Liara and is intentionally left for the database operator to run:

```sh
pg_dump "$SOURCE_DB_URI" --schema=public --exclude-table=public._prisma_migrations --data-only --format=custom --no-owner --no-acl --file=supabase-data.dump
pg_restore --list supabase-data.dump
pg_restore --dbname="$TARGET_DB_URI" --schema=public --data-only --no-owner --no-acl --single-transaction --exit-on-error supabase-data.dump
```

The custom archive preserves stored IDs and exact PostgreSQL values, including numeric monetary values, timestamps, tokens, and historical rows. It also carries sequence state. `pg_restore` orders table data using catalog dependencies and commits the load atomically. If restoration fails, do not retry into the partially loaded target; inspect the failure and agree on a repair or a new empty target with the owner. Never reset the existing target or disable constraints to force a partial load.

## Verify before cutover

Compare source and target row counts for every application table, sequence values, primary-key/null/unique/FK violations, financial aggregates grouped by currency, latest status/ownership/assignment histories, import outcomes, and tracking-token counts. Compare counts with a repeatable read-only snapshot after writes are paused. Exercise application workflows only after the owner authorizes a test dataset/write window; then switch the deployed `DB_URI` during the planned cutover. Retain the source backup and rollback plan according to the operator's retention policy.

Do not copy Prisma's `_prisma_migrations` table as application data. It is migration-tool metadata, not business history. The legacy Prisma migration history was removed from the working tree after the unified SQL migration was verified against both schema catalogs.
