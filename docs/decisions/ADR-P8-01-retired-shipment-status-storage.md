# Retain Retired Shipment Status Values for History

Status: accepted

## Context

`WAITING_FOR_CARRIER` is removed from the active ShipmentCase status catalog, but it is a PostgreSQL enum value referenced by current-status and append-only history columns. Removing the enum member would require rewriting or converting persisted case and history values.

## Decision

Retain `WAITING_FOR_CARRIER` in PostgreSQL as a deprecated storage value. Add the new queue and ready-to-load enum values incrementally. The application catalog, update schemas, and update controls exclude the retired value; case display, history, and filters continue to recognize it. Existing cases are not remapped without a separately approved decision.

## Consequences

- Database history remains intact and existing rows remain readable.
- Application updates cannot create new `WAITING_FOR_CARRIER` values.
- The retired value remains visible in filters and remains eligible for carrier operations for compatibility.
- A future enum cleanup requires a new census and an explicit data-retention decision.
