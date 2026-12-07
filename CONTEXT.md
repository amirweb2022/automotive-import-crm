# Automotive Import Operations

This context defines the vehicle and transport terms used by the automotive import operations CRM.

## Vehicle identity

**Vehicle**:
The physical automobile identified internally by an immutable database ID.
_Avoid_: ShipmentCase

**Chassis number**:
A string identifying a vehicle in the source records. It may contain letters, digits, or other characters, may have any length, and is not unique; vehicle details distinguish matching results. Excel intake stores its final six displayed characters, or the complete value if shorter.
_Avoid_: Chassis suffix

**VIN**:
A source vehicle identification number, often 17 characters. It is one possible chassis-number value, not a format requirement.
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

**Operational status**:
The ordered progress label for one ShipmentCase. The active catalog is distinct from case lifecycle and physical location. Retired status values may remain stored and readable for historical compatibility but cannot be selected for new updates.
