CREATE TABLE "shipment_case_vehicles" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "actor_id" UUID,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_case_vehicles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipment_case_vehicles_case_fkey"
    FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "shipment_case_vehicles_vehicle_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "shipment_case_vehicles_actor_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "employees"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "shipment_case_vehicles" ("id", "shipment_case_id", "vehicle_id", "actor_id", "assigned_at")
SELECT
  'scv_' || sc."id",
  sc."id",
  sc."vehicle_id",
  (SELECT h."actor_id" FROM "shipment_status_history" h WHERE h."shipment_case_id" = sc."id" ORDER BY h."occurred_at" ASC LIMIT 1),
  sc."created_at"
FROM "shipment_cases" sc;

CREATE UNIQUE INDEX "shipment_case_vehicles_case_vehicle_key"
ON "shipment_case_vehicles"("shipment_case_id", "vehicle_id");
CREATE INDEX "shipment_case_vehicles_vehicle_case_idx"
ON "shipment_case_vehicles"("vehicle_id", "shipment_case_id");

DROP INDEX "shipment_cases_one_open_per_vehicle";
DROP INDEX "shipment_cases_vehicle_id_lifecycle_idx";
ALTER TABLE "shipment_cases" DROP CONSTRAINT "shipment_cases_vehicle_id_fkey";
ALTER TABLE "shipment_cases" DROP COLUMN "vehicle_id";

ALTER TABLE "sea_voyage_vehicles" DROP CONSTRAINT "sea_voyage_vehicles_vehicle_fkey";
DROP INDEX "sea_voyage_vehicles_active_vehicle_key";
ALTER TABLE "sea_voyage_vehicles" DROP COLUMN "vehicle_id";
ALTER TABLE "sea_voyage_vehicles" RENAME TO "sea_voyage_case_assignments";

ALTER TABLE "carrier_trip_vehicles" DROP CONSTRAINT "carrier_trip_vehicles_vehicle_fkey";
DROP INDEX "carrier_trip_vehicles_active_vehicle_key";
ALTER TABLE "carrier_trip_vehicles" DROP COLUMN "vehicle_id";
ALTER TABLE "carrier_trip_vehicles" RENAME TO "carrier_trip_case_assignments";

ALTER TABLE "transport_legs" RENAME COLUMN "sea_voyage_vehicle_id" TO "sea_voyage_assignment_id";
ALTER TABLE "transport_legs" RENAME COLUMN "carrier_trip_vehicle_id" TO "carrier_trip_assignment_id";

CREATE OR REPLACE FUNCTION enforce_trip_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  trip_capacity INTEGER;
  active_vehicle_count INTEGER;
  new_vehicle_count INTEGER;
BEGIN
  IF NEW."removed_at" IS NULL THEN
    PERFORM 1
    FROM "carrier_trips"
    WHERE "id" = NEW."trip_id"
    FOR UPDATE;

    SELECT c."capacity"
    INTO trip_capacity
    FROM "carrier_trips" t
    JOIN "carriers" c ON c."id" = t."carrier_id"
    WHERE t."id" = NEW."trip_id";

    SELECT COALESCE(SUM((
      SELECT count(*) FROM "shipment_case_vehicles" m
      WHERE m."shipment_case_id" = a."shipment_case_id"
    )), 0)
    INTO active_vehicle_count
    FROM "carrier_trip_case_assignments" a
    WHERE a."trip_id" = NEW."trip_id"
      AND a."removed_at" IS NULL
      AND a."id" <> NEW."id";

    SELECT count(*)
    INTO new_vehicle_count
    FROM "shipment_case_vehicles" m
    WHERE m."shipment_case_id" = NEW."shipment_case_id";

    IF active_vehicle_count + new_vehicle_count > trip_capacity THEN
      RAISE EXCEPTION
        'carrier capacity exceeded'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
