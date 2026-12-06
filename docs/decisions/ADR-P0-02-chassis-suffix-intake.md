# Superseded: Use chassis suffixes for new vehicle intake

Status: Superseded by the owner direction dated 6 December 2026 in the [vehicle Excel import specification](../specs/vehicle-excel-import.md).

The original decision stored the final six numeric chassis digits for new intake and preserved full VIN values already recorded. It treated suffixes as non-unique and retained the immutable internal vehicle ID as relational identity.

The current contract accepts unrestricted chassis-number strings. Excel import extracts the final six displayed characters and skips exact duplicates only within the current batch. Keep this record as the history of the prior decision; do not use it as the current intake rule.
