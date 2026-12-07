-- Keep the retired WAITING_FOR_CARRIER enum value for existing records and history.
-- Application update schemas no longer accept it as a target status.
ALTER TYPE "ShipmentStatus"
  ADD VALUE IF NOT EXISTS 'QUEUED_FOR_UNLOADING' BEFORE 'UNLOADED_AT_LENGEH';

ALTER TYPE "ShipmentStatus"
  ADD VALUE IF NOT EXISTS 'READY_FOR_LOADING_AT_LENGEH' AFTER 'UNLOADED_AT_LENGEH';
