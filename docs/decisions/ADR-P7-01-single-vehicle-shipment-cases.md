# One Shipment Case per Vehicle

Status: accepted

The earlier multi-vehicle ShipmentCase model is replaced: every shipment case represents exactly one vehicle so status, clearance, history, and lifecycle can progress independently. Vehicles may have multiple historical cases but at most one open case; voyages and carrier trips continue to group movement by assigning multiple cases. Existing grouped cases will be split with preserved case-scoped history and per-vehicle SMS snapshots only after a read-only migration census is reviewed and explicitly approved by the project owner.
