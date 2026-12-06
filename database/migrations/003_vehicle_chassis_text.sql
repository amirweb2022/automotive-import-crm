BEGIN;

ALTER TABLE vehicles
  ALTER COLUMN vin TYPE TEXT;

ALTER TABLE vehicle_import_rows
  ALTER COLUMN vin TYPE TEXT;

ALTER TABLE vehicles
  DROP CONSTRAINT vehicles_identifier_format;

COMMIT;
