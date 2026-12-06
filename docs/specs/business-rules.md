# Business Rules

Primary source: `docs/PRD.md`; domain boundaries follow accepted decisions in [ADR-P0-01](../decisions/ADR-P0-01-domain-boundaries.md). These rules do not approve a database schema.

## Vehicle, case, ownership and assignment

- Vehicle intake stores chassis numbers as unrestricted strings. Excel intake extracts the last six displayed characters, or keeps the whole value if shorter. Values remain non-unique; use a distinct immutable internal vehicle ID and separate ShipmentCase ID.
- A vehicle may exist without a ShipmentCase. A ShipmentCase is created when a transport process is initiated.
- A vehicle may have multiple historical ShipmentCases, but at most one active case. Preserve all prior cases and their histories.
- Chassis length, format, and character type are not intake validation rules. Model, year, price and customer are optional; seller is identified when known.
- In Excel import, exact duplicate extracted chassis values within the current batch are the only business validation: keep the first occurrence and report later occurrences as skipped. Matching values in other batches remain importable. Workbook/file checks and failures needed to protect persistence remain technical checks. See [vehicle Excel import](vehicle-excel-import.md).
- Company ownership can exist without a buyer. Vehicle assignment or sale before destination arrival is permitted.
- Ownership changes and customer assignments have independent effective-dated histories. Assignment changes do not imply ownership transfer.
- When a sale transfers ownership, explicitly record an ownership change; sale without transfer does not imply one.
- Owner, customer, seller, service buyer and document recipient are distinct roles, even when one party fills several.

## ShipmentCase status, lifecycle and location

- Operational status belongs to ShipmentCase, not Vehicle. ShipmentCase lifecycle state is separately `Open` or `Closed`.
- Operational status describes process progress. Last-reported physical location, destination, parking location, and ETA are separate data.
- Location corrections and ETA changes do not independently change operational status. Customer tracking pages show only the latest approved status and parking information.
- Destination is configurable, initially including Jolfa, Amirabad, Bandar Anzali, Khorramshahr, Kish and Qeshm. Parking location is free text.
- A carrier trip has many vehicles/cases with one common destination; mixed destinations are invalid.
- Kish/Qeshm may need road and/or additional sea legs; model legs flexibly.
- ETA behind the fence is manually entered/revised and presented as an estimate. No live tracking or automated ETA.
- On voyage/carrier reassignment, preserve assignment history and prevent conflicting concurrent active assignments.
- Employees may confirm Bandar Lengeh unloading and behind-fence arrival; manager approval is not required.
- Holds, destination changes, reassignment, cancellation and correction are recognized exceptions. Corrections require reason/traceable audit history and must not silently erase events.

## Clearance and closure

- Customer-managed clearance: document handover occurs before ShipmentCase closure.
- Company-managed clearance: operational status proceeds `In Clearance` -> `Cleared`; document handover occurs before ShipmentCase closure.
- Case lifecycle state `Closed` is not an operational status.
- **OPEN DECISION:** exact procedure/actor for recording clearance responsibility.

## Customer tracking

- Permanent customer tracking links are public, read-only, and token-scoped.
- Tracking shows only approved fields for currently open shipment cases and never exposes staff navigation or administrative data.
- SMS delivery, templates, retries, and provider integrations are outside the application scope.

## Costs, audit and access

- A vehicle can have multiple cost line items. Each has independent amount, currency, payment amount, payment state and dates; states include paid, unpaid and partial. No in-app payment processing.
- **OPEN DECISION:** actual currencies, cost categories, payment reference requirements, and whether partial payments are used operationally.
- Every significant write is attributed to an authenticated staff user.
- All staff initially may view/edit all vehicle records. Account management, system configuration and destructive administrative actions are admin-only. Exact role assignments remain an `OPEN DECISION`.
- Corrections create traceable audit entries rather than silently erasing prior history.

## Employee passwords

- Newly created and reset employee passwords contain between 4 and 12 characters, inclusive.
- Login accepts existing passwords independently of the new-password policy so existing accounts remain usable.
- Passwords remain Argon2-hashed; this policy does not change login throttling, secure session handling, or authorization.
- **Security risk:** a 4-character minimum substantially increases password guessing risk, particularly for predictable passwords. The existing login throttle and Argon2 hashing reduce but do not eliminate that risk. Do not weaken or remove either control as part of this policy change.
- Acceptance tests: `lib/auth/validation.test.ts` verifies inclusive length boundaries and confirms login validation retains compatibility with passwords longer than 12 characters.

## Other unresolved decisions

- **OPEN DECISION:** exact exception triggers/status effects, who may cancel or change destinations, and confirmation of multi-leg transfers.
- The approved Excel source format and invalid-row policy are defined in [the vehicle Excel import specification](vehicle-excel-import.md).
- **OPEN DECISION:** retention, hosting region, backup frequency and availability targets before production.
