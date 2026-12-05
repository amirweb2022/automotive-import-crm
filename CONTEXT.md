# Automotive Import Operations

This context defines the vehicle and transport terms used by the automotive import operations CRM.

## Vehicle identity

**Vehicle**:
The physical automobile identified internally by an immutable database ID.
_Avoid_: ShipmentCase

**Chassis suffix**:
The last six numeric chassis digits entered for new vehicle intake. Suffixes are not unique; vehicle details distinguish matching results.
_Avoid_: VIN (for newly entered suffixes)

**Legacy VIN**:
A full 17-character vehicle identification number retained on records created before suffix-based intake.
_Avoid_: Chassis suffix

## Transport

**ShipmentCase**:
An initiated transport process for exactly one vehicle. Its status, status history, ETA, clearance process, lifecycle, handover, and transport progression belong to that vehicle's case.
_Avoid_: Vehicle

**Part**:
A positive integer identifying a part of a vessel shipment. A vessel shipment has at most one current part number, which may be unassigned.
_Avoid_: Voyage part

**Voyage**:
A vessel journey that may carry many shipment cases and receives a system-generated voyage code. Each case represents one vehicle.

**Carrier trip**:
A carrier movement for one destination with a manifest of shipment cases; capacity is counted in vehicles, one per case.
