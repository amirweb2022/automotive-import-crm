-- Rollout gate: run `npm run db:shipment-case-census` against the target database,
-- reconcile its output, and obtain owner sign-off before deployment. This migration
-- deliberately aborts without changing rows when grouped/orphan cases need splitting.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM shipment_case_vehicles GROUP BY shipment_case_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Grouped shipment cases require an approved split/reconciliation run before this migration';
  END IF;
  IF EXISTS (
    SELECT 1 FROM shipment_cases s LEFT JOIN shipment_case_vehicles m
      ON m.shipment_case_id = s.id WHERE m.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Orphan shipment cases require reconciliation before this migration';
  END IF;
  IF EXISTS (
    SELECT 1 FROM shipment_case_vehicles m JOIN shipment_cases s
      ON s.id = m.shipment_case_id WHERE s.lifecycle = 'OPEN'
    GROUP BY m.vehicle_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Vehicles with multiple open cases require reconciliation before this migration';
  END IF;
END $$;

-- Keep existing VOY and CAR identifiers. Assign public identifiers to records
-- created before server-side generation was added.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);
ALTER TABLE shipment_cases ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);
ALTER TABLE carrier_trips ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);
ALTER TABLE clearance_processes ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);
ALTER TABLE vehicle_costs ADD COLUMN IF NOT EXISTS identifier VARCHAR(32);

WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM customers WHERE identifier IS NULL
)
UPDATE customers c SET identifier = 'CUS-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE c.id = numbered.id;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM vehicles WHERE identifier IS NULL
)
UPDATE vehicles v SET identifier = 'VEH-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE v.id = numbered.id;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM shipment_cases WHERE identifier IS NULL
)
UPDATE shipment_cases s SET identifier = 'SHP-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE s.id = numbered.id;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM carrier_trips WHERE identifier IS NULL
)
UPDATE carrier_trips t SET identifier = 'TRP-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE t.id = numbered.id;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY started_at, id) AS n FROM clearance_processes WHERE identifier IS NULL
)
UPDATE clearance_processes c SET identifier = 'CLR-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE c.id = numbered.id;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM vehicle_costs WHERE identifier IS NULL
)
UPDATE vehicle_costs c SET identifier = 'CST-' || lpad(numbered.n::text, 6, '0') FROM numbered WHERE c.id = numbered.id;

ALTER TABLE customers ALTER COLUMN identifier SET NOT NULL;
ALTER TABLE vehicles ALTER COLUMN identifier SET NOT NULL;
ALTER TABLE shipment_cases ALTER COLUMN identifier SET NOT NULL;
ALTER TABLE carrier_trips ALTER COLUMN identifier SET NOT NULL;
ALTER TABLE clearance_processes ALTER COLUMN identifier SET NOT NULL;
ALTER TABLE vehicle_costs ALTER COLUMN identifier SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS customers_identifier_key ON customers(identifier);
CREATE UNIQUE INDEX IF NOT EXISTS vehicles_identifier_key ON vehicles(identifier);
CREATE UNIQUE INDEX IF NOT EXISTS shipment_cases_identifier_key ON shipment_cases(identifier);
CREATE UNIQUE INDEX IF NOT EXISTS carrier_trips_identifier_key ON carrier_trips(identifier);
CREATE UNIQUE INDEX IF NOT EXISTS clearance_processes_identifier_key ON clearance_processes(identifier);
CREATE UNIQUE INDEX IF NOT EXISTS vehicle_costs_identifier_key ON vehicle_costs(identifier);

ALTER TABLE shipment_cases ADD COLUMN vehicle_id TEXT;
ALTER TABLE shipment_cases ADD COLUMN vehicle_assigned_at TIMESTAMPTZ(3);
ALTER TABLE shipment_cases ADD COLUMN vehicle_assigned_by_id UUID;
ALTER TABLE shipment_cases ADD COLUMN split_from_case_id TEXT;
UPDATE shipment_cases s SET vehicle_id = m.vehicle_id, vehicle_assigned_at = m.assigned_at, vehicle_assigned_by_id = m.actor_id
FROM shipment_case_vehicles m WHERE m.shipment_case_id = s.id;
ALTER TABLE shipment_cases ALTER COLUMN vehicle_id SET NOT NULL;
ALTER TABLE shipment_cases ALTER COLUMN vehicle_assigned_at SET NOT NULL;
ALTER TABLE shipment_cases ALTER COLUMN vehicle_assigned_at SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE shipment_cases ADD CONSTRAINT shipment_cases_vehicle_id_fkey
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE shipment_cases ADD CONSTRAINT shipment_cases_vehicle_assigned_by_id_fkey
  FOREIGN KEY (vehicle_assigned_by_id) REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE shipment_cases ADD CONSTRAINT shipment_cases_split_from_case_id_fkey
  FOREIGN KEY (split_from_case_id) REFERENCES shipment_cases(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX shipment_cases_vehicle_id_lifecycle_idx ON shipment_cases(vehicle_id, lifecycle);
CREATE INDEX shipment_cases_split_from_case_id_idx ON shipment_cases(split_from_case_id);
CREATE UNIQUE INDEX shipment_cases_one_open_per_vehicle
  ON shipment_cases(vehicle_id) WHERE lifecycle = 'OPEN';
DROP TABLE shipment_case_vehicles;

-- Capacity is now one vehicle per case, so count active case assignments directly.
CREATE OR REPLACE FUNCTION enforce_trip_capacity()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE trip_capacity INTEGER; active_case_count INTEGER;
BEGIN
  IF NEW.removed_at IS NULL THEN
    PERFORM 1 FROM carrier_trips WHERE id = NEW.trip_id FOR UPDATE;
    SELECT c.capacity INTO trip_capacity FROM carrier_trips t JOIN carriers c ON c.id = t.carrier_id WHERE t.id = NEW.trip_id;
    SELECT count(*) INTO active_case_count FROM carrier_trip_case_assignments a
      WHERE a.trip_id = NEW.trip_id AND a.removed_at IS NULL AND a.id <> NEW.id;
    IF active_case_count + 1 > trip_capacity THEN
      RAISE EXCEPTION 'carrier capacity exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

INSERT INTO identifier_counters(scope, value)
SELECT 'customer', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM customers ON CONFLICT(scope) DO NOTHING;
INSERT INTO identifier_counters(scope, value)
SELECT 'vehicle', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM vehicles ON CONFLICT(scope) DO NOTHING;
INSERT INTO identifier_counters(scope, value)
SELECT 'shipmentCase', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM shipment_cases ON CONFLICT(scope) DO NOTHING;
INSERT INTO identifier_counters(scope, value)
SELECT 'carrierTrip', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM carrier_trips ON CONFLICT(scope) DO NOTHING;
INSERT INTO identifier_counters(scope, value)
SELECT 'clearance', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM clearance_processes ON CONFLICT(scope) DO NOTHING;
INSERT INTO identifier_counters(scope, value)
SELECT 'cost', COALESCE(MAX(substring(identifier from 5)::bigint), 0) FROM vehicle_costs ON CONFLICT(scope) DO NOTHING;

-- Preserve immutable outcomes. Only unsent queue entries containing a literal
-- internal status token are localized in place; sent/skipped/failed snapshots remain untouched.
UPDATE sms_events SET rendered_message = replace(rendered_message, 'RECEIVED_IN_DUBAI', 'دریافت در دبی')
WHERE status = 'PENDING' AND rendered_message LIKE '%RECEIVED_IN_DUBAI%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'LOADED_ON_VESSEL', 'بارگیری روی شناور')
WHERE status = 'PENDING' AND rendered_message LIKE '%LOADED_ON_VESSEL%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'AT_SEA', 'در مسیر دریایی')
WHERE status = 'PENDING' AND rendered_message LIKE '%AT_SEA%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'UNLOADED_AT_LENGEH', 'تخلیه در بندر لنگه')
WHERE status = 'PENDING' AND rendered_message LIKE '%UNLOADED_AT_LENGEH%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'WAITING_FOR_CARRIER', 'در انتظار حمل زمینی')
WHERE status = 'PENDING' AND rendered_message LIKE '%WAITING_FOR_CARRIER%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'IN_TRANSIT_TO_DESTINATION', 'در مسیر مقصد')
WHERE status = 'PENDING' AND rendered_message LIKE '%IN_TRANSIT_TO_DESTINATION%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'ARRIVED_BEHIND_FENCE', 'رسیده پشت گمرک')
WHERE status = 'PENDING' AND rendered_message LIKE '%ARRIVED_BEHIND_FENCE%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'IN_CLEARANCE', 'در حال ترخیص')
WHERE status = 'PENDING' AND rendered_message LIKE '%IN_CLEARANCE%';
UPDATE sms_events SET rendered_message = replace(rendered_message, 'CLEARED', 'ترخیص‌شده')
WHERE status = 'PENDING' AND rendered_message LIKE '%CLEARED%';
