# Vehicle Import Lifecycle

This specification follows `docs/PRD.md` and the accepted domain decisions in [ADR-P0-01](../decisions/ADR-P0-01-domain-boundaries.md). It describes known workflow and leaves unspecified behavior open.

## 1. Vehicle registration and case initiation

1. Register a vehicle with the required last six numeric chassis digits and a separate immutable internal vehicle ID. Suffixes are not unique. Existing full 17-character VIN values remain unchanged and searchable. Model, year, price and customer may be optional; identify the seller when known.
2. Vehicle details use Persian labels, headings, messages, and documented status labels in RTL. Unexpected status values use a Persian unknown-status label rather than exposing an implementation code. Manufacturing years display as ungrouped ASCII digits (for example, `2026`).
3. A vehicle may exist without a ShipmentCase. Create a separate case ID when a transport process is initiated; the case owns the operational workflow and history.
4. A vehicle may have multiple historical cases, with no more than one active case. Preserve every prior case and its history.
5. Record ownership separately from customer assignment, with independent effective-dated histories. A company-owned vehicle may have no buyer. Assignment or sale before destination arrival is allowed; when a sale transfers ownership, explicitly record the ownership change.

Vehicle edit APIs follow partial-update semantics: omitted fields remain unchanged; explicit `null` clears nullable data. Blank optional text is normalized to `null`. Required values remain validated.

## 2. Dubai receipt

Record Dubai receipt, including seller/handover party and information communicated by Mr. Shabani. A staff user records the event; significant writes are attributed to the authenticated user. A receipt event need not be treated as a status transition unless its approved status definition says so.

## 3. Vessel loading and sea transit

1. Assign the vehicle/case to a voyage on a vessel. Record vessel name, bill of lading number, loading/departure dates and estimated arrival date.
2. A voyage may carry many vehicles; a vessel may have many voyages.
3. Record loading and departure as ShipmentCase operational events/statuses according to the approved status catalog. Reassignment retains prior voyage assignments and prevents conflicting concurrent active assignments.
4. Voyage proceeds from Dubai toward Bandar Lengeh. The PRD identifies sea transit as a customer status event. **OPEN DECISION:** its canonical status label and approved SMS template.
5. ETA is manually supplied and remains an estimate; do not infer live location or automated ETA.

## 4. Bandar Lengeh port operations

1. An authorized employee confirms arrival/unloading at Bandar Lengeh; no separate manager approval is required.
2. Record physical location separately from operational status. Port holds, staging, or exception notes may be recorded; a parking hold is possible.
3. Preserve corrections and event history. Corrections require traceable audit entries rather than silent replacement. A location correction does not by itself trigger a status SMS.

## 5. Onward transport and destination arrival

1. Assign one or more vehicles/cases to a carrier trip. The trip has one common destination, a driver, and transporter plate details. Reject a mixed-destination manifest.
   Carrier trip creation accepts an initial list of distinct eligible open ShipmentCase IDs. Eligible cases are open and waiting for a carrier. The Persian RTL form searches cases by chassis number, shows identifying vehicle details (suffixes may repeat), permits multiple distinct vehicles to be selected, and lets staff remove each selection before submission. Duplicate case or vehicle IDs are rejected; two different vehicles with the same chassis suffix remain selectable. A trip and its initial assignments/road legs are created atomically; carrier capacity and active-leg rules apply to the full list. The Prisma `CarrierTripVehicle` join rows retain assignment history, so existing trip associations are preserved and no data migration is required for this UI/API change.
   Acceptance criteria and regression coverage: `components/transport/case-multi-selector.test.tsx` covers search, multiple selection, duplicate prevention, chassis-suffix collisions, and individual removal; `lib/transport/optional-fields.test.ts` covers distinct case IDs; transport service tests cover duplicate vehicle IDs and multi-case creation; trip details tests cover manifest display and assignment management.
2. Preserve prior carrier assignments on reassignment and prevent conflicting concurrent active assignments.
3. Model transport legs flexibly. Kish and Qeshm may require road and/or additional sea legs; do not assume a single road leg.
4. Record destination arrival behind the customs fence, selected destination, and free-text parking location. Arrival is a status/event and location update according to their separate definitions.
5. An employee may confirm behind-fence arrival without manager approval.
6. Record ETA manually and revise as needed. ETA changes do not independently trigger status SMS.

## 6. Clearance, handover and case closure

1. Determine whether the customer or company arranges clearance. **OPEN DECISION:** exact point, actor, and procedure for recording this responsibility.
2. If the customer arranges clearance, document handover (recipient name and date) precedes closing the ShipmentCase.
3. If the company arranges clearance, operational status progresses through `In Clearance` and then `Cleared`; document handover precedes closing the ShipmentCase.
4. Closing changes case lifecycle state to `Closed`, separately from operational status. File uploads are not part of MVP.

## Notifications and exceptions

- Generate SMS only for approved customer-notifiable ShipmentCase status transitions, to the active case's designated service customer if there is a valid recipient.
- Metadata edits, location corrections, and ETA revisions do not independently generate status SMS.
- Assignment/sale, hold, destination changes, cancellation, and corrections are recognized operational events/exceptions, but their exact status effects and notification behavior remain `OPEN DECISION` unless defined by an approved status transition.
- For missing operational detail, record an `OPEN DECISION`; do not infer a new transition or notification requirement.
