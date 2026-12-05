# Domain Glossary

This glossary records the concepts in `docs/PRD.md` and the accepted P0-01 domain decisions in [ADR-P0-01](../decisions/ADR-P0-01-domain-boundaries.md). The decision record does not approve a database schema.

## Core entities and relationships

| Concept | Meaning and relationships |
| --- | --- |
| Vehicle | The physical automobile identified by a separate immutable internal vehicle ID. New records store a six-digit chassis suffix; legacy records may retain their full VIN. A vehicle may exist before any shipment process begins and may have multiple historical shipment cases, but no more than one active case. Ownership and customer-assignment histories are vehicle-level and independent. |
| Chassis suffix | The last six numeric chassis digits entered for new vehicle intake. It is searchable but not unique; vehicle selection uses additional vehicle details to distinguish matching suffixes. |
| ShipmentCase | The operational record for one initiated transport process and exactly one vehicle. It owns that vehicle's independent operational status, status history, lifecycle, ETA, clearance process, handover, closure, and transport progression. All cases and their histories are retained. See [shipment case relationship](shipment-case-grouping.md). |
| Case lifecycle state | Whether a ShipmentCase is `Open` or `Closed`. This is separate from its operational status. A case closes after document handover under either clearance path. |
| Administrative tracking links | A staff worklist of customers whose currently assigned vehicle has at least one open ShipmentCase. Eligibility follows current customer assignment and open-case lifecycle; it does not change the customer's permanent public tracking token. |
| Operational status | The progress of a ShipmentCase through transport. Phase 2 defines Dubai receipt, vessel loading/departure, Bandar Lengeh unloading, carrier waiting/departure, and behind-fence arrival statuses. Clearance statuses remain future definitions. Status is distinct from physical location, lifecycle, assignments, metadata, and ETA. |
| Physical location | The last-reported location of a vehicle, recorded separately from ShipmentCase operational status. Destination, free-text parking location, and location corrections are location data, not status transitions by themselves. |
| Operational date | A staff-entered business date, such as a cost date, ETA, transport milestone, or document handover date. It has no time-of-day and is represented canonically as an ISO Gregorian date. |
| Audit instant | A system-recorded point in time used to order or attribute activity, such as creation, update, or event recording. It remains a timezone-aware instant. |
| Party | A person or company participating in operations. Customer/buyer, owner, seller, service buyer, document recipient, handover party, driver, and transporter are distinct roles even where one party fills several. |
| Ownership history | Effective-dated records of who owns the vehicle. A sale that transfers ownership must explicitly record an ownership change. |
| Customer assignment history | Effective-dated records of customer assignment, independent of ownership. Assignment does not itself establish or transfer ownership. The current customer assignment determines which customer tracking link displays the vehicle. |
| Seller / handover party | Party from or through whom the vehicle is received in Dubai. Seller may be unknown at registration. Dubai receipt information may be communicated by Mr. Shabani and recorded by staff. |
| Vessel / Voyage | A vessel can have many voyages. A voyage is a vessel journey from Dubai toward Bandar Lengeh and can have many vehicle assignments; it records bill of lading and schedule details. |
| Part | A positive integer identifying a part of one vessel shipment. A vessel shipment owns the current optional part number; shipment cases resolve it through their vessel assignment. |
| Voyage case assignment | A one-vehicle ShipmentCase's membership in a voyage manifest. A voyage may contain multiple cases; prior assignments remain in history and conflicting active assignments are prevented. |
| Transport leg | A movement segment with a mode and route. A ShipmentCase may have flexible road and/or additional sea legs, especially for Kish and Qeshm. |
| Carrier trip | A carrier movement with a manifest of shipment cases and their vehicles, all sharing one destination, plus driver and transporter/plate details. Capacity is measured in vehicles; prior assignments remain in history. |
| Destination | A configurable planned destination, initially including Jolfa, Amirabad, Bandar Anzali, Khorramshahr, Kish, and Qeshm. A carrier trip has one common destination. |
| Parking record / hold | Physical parking location and operational hold information. Parking location is free text; port holds and staging exceptions are recorded. |
| Status event | Timestamped ShipmentCase operational status transition attributed to an authenticated staff user. Approved status and parking information may appear on the customer's tracking page. |
| Clearance record | Records clearance responsibility and company-clearance progression. Customer-managed and company-managed clearance use different operational status paths. |
| Document handover | Records recipient name and date. Handover precedes case closure; file uploads are outside MVP. |
| Vehicle cost / payment | A vehicle may have multiple cost items, each with independent amount, currency, payment amount/state and dates. Payment processing is not part of the product. |
| Staff user / audit log | Authenticated staff actor and trace of significant writes. All staff may initially view/edit vehicle records; account/configuration/destructive administration is admin-only. |
| Import batch / row | An auditable upload of the canonical six-column XLSX workbook and one source data row. The chassis suffix is required and non-unique; other supported attributes may be blank. Invalid rows are rejected while valid rows import; unexpected system failures leave the batch resumable. |

## Relationship summary

- A vehicle may be company-owned without a buyer and may exist without a ShipmentCase.
- A vehicle can have multiple historical ShipmentCases but at most one active case; prior cases and all their histories remain preserved.
- Ownership changes and customer assignments have separate, effective-dated histories. A sale records an ownership change only when ownership actually transfers.
- Operational status and physical location are separate; a location correction does not itself change case status.
- Customer tracking follows the current customer assignment and does not expose closed shipment cases.
- Each ShipmentCase contains exactly one vehicle. A vehicle may have multiple historical cases but at most one open case; each case progresses and closes independently.
- A vessel has many voyages; a voyage has many case assignments. A carrier trip has many case assignments and exactly one common destination.
- Vessel shipments with the same vessel name remain separate imports, and each shipment has at most one current part number.

## Terms to keep distinct

- **Vehicle** is the automobile; **ShipmentCase** is an initiated transport process. New intake uses a chassis suffix; a full VIN may appear only on legacy records.
- **Operational status** is process progress; **physical location** is last reported whereabouts.
- **Case lifecycle state** (`Open`/`Closed`) is separate from operational status.
- **Owner** is not necessarily the customer or document recipient.
- **Customer assignment** is not ownership transfer.
- **Destination arrival** means confirmed arrival behind the customs fence, not an ETA or port arrival.
- **Estimate** is manually entered/revised ETA, not live tracking.
