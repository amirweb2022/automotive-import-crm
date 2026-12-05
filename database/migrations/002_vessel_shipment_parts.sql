BEGIN;

ALTER TABLE vessel_shipments
  ADD COLUMN part_number BIGINT,
  ADD CONSTRAINT vessel_shipments_part_number_positive
    CHECK (part_number IS NULL OR part_number > 0);

-- Staged intent belongs to the import workflow only until the vessel shipment
-- is created; the value is cleared after it is copied to the source-of-truth row.
ALTER TABLE vehicle_import_batches
  ADD COLUMN requested_part_number BIGINT,
  ADD CONSTRAINT vehicle_import_batches_requested_part_positive
    CHECK (requested_part_number IS NULL OR requested_part_number > 0);

CREATE INDEX vessel_shipments_vessel_name_idx
  ON vessel_shipments (vessel_name);
CREATE INDEX vessel_shipments_part_number_idx
  ON vessel_shipments (part_number);

CREATE TABLE vessel_shipment_part_history (
  id TEXT PRIMARY KEY,
  vessel_shipment_id TEXT NOT NULL REFERENCES vessel_shipments(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  previous_part_number BIGINT,
  new_part_number BIGINT,
  actor_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  occurred_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT vessel_shipment_part_history_change CHECK (
    previous_part_number IS DISTINCT FROM new_part_number
  )
);

CREATE INDEX vessel_shipment_part_history_shipment_time_idx
  ON vessel_shipment_part_history (vessel_shipment_id, occurred_at DESC);

COMMIT;
