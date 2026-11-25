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
An initiated transport process for a vehicle, with its own status, assignments, and history.
_Avoid_: Vehicle

**Voyage**:
A vessel journey that may carry many vehicle cases and receives a system-generated voyage code.

**Carrier trip**:
A carrier movement for one destination with a manifest of vehicle cases.
