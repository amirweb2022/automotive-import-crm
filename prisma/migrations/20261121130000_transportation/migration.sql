
CREATE TYPE "ShipmentLifecycle" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "ShipmentStatus" AS ENUM ('RECEIVED_IN_DUBAI', 'LOADED_ON_VESSEL', 'AT_SEA', 'UNLOADED_AT_LENGEH', 'WAITING_FOR_CARRIER', 'IN_TRANSIT_TO_DESTINATION', 'ARRIVED_BEHIND_FENCE', 'IN_CLEARANCE', 'CLEARED');
CREATE TYPE "TransportMode" AS ENUM ('SEA', 'ROAD');

CREATE TABLE "shipment_cases" (
  "id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "lifecycle" "ShipmentLifecycle" NOT NULL DEFAULT 'OPEN',
  "status" "ShipmentStatus" NOT NULL DEFAULT 'RECEIVED_IN_DUBAI',
  "estimated_arrival_at" TIMESTAMPTZ(3),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "shipment_cases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipment_cases_vehicle_id_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "shipment_cases_one_open_per_vehicle"
ON "shipment_cases"("vehicle_id")
WHERE "lifecycle" = 'OPEN';

CREATE INDEX "shipment_cases_vehicle_id_lifecycle_idx"
ON "shipment_cases"("vehicle_id", "lifecycle");

CREATE TABLE "shipment_status_history" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "from_status" "ShipmentStatus",
  "to_status" "ShipmentStatus" NOT NULL,
  "actor_id" UUID NOT NULL,
  "reason" VARCHAR(1000),
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipment_status_history_case_fkey"
    FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "shipment_status_history_actor_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "employees"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "shipment_status_history_case_time_idx"
ON "shipment_status_history"("shipment_case_id", "occurred_at");

CREATE TABLE "sea_voyages" (
  "id" TEXT NOT NULL,
  "identifier" VARCHAR(80) NOT NULL,
  "vessel_name" VARCHAR(160) NOT NULL,
  "origin_port" VARCHAR(120) NOT NULL DEFAULT 'Dubai',
  "destination_port" VARCHAR(120) NOT NULL DEFAULT 'Bandar Lengeh',
  "estimated_departure_at" TIMESTAMPTZ(3) NOT NULL,
  "actual_departure_at" TIMESTAMPTZ(3),
  "estimated_arrival_at" TIMESTAMPTZ(3) NOT NULL,
  "actual_arrival_at" TIMESTAMPTZ(3),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "sea_voyages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sea_voyages_identifier_key"
ON "sea_voyages"("identifier");

CREATE TABLE "carriers" (
  "id" TEXT NOT NULL,
  "identifier" VARCHAR(80) NOT NULL,
  "registration_plate" VARCHAR(40) NOT NULL,
  "driver_name" VARCHAR(160) NOT NULL,
  "driver_phone" VARCHAR(40),
  "capacity" INTEGER NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "carriers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "carriers_capacity_positive" CHECK ("capacity" > 0)
);

CREATE UNIQUE INDEX "carriers_identifier_key"
ON "carriers"("identifier");

CREATE UNIQUE INDEX "carriers_registration_plate_key"
ON "carriers"("registration_plate");

CREATE TABLE "carrier_trips" (
  "id" TEXT NOT NULL,
  "carrier_id" TEXT NOT NULL,
  "origin" VARCHAR(120) NOT NULL DEFAULT 'Bandar Lengeh',
  "destination" VARCHAR(120) NOT NULL,
  "planned_departure_at" TIMESTAMPTZ(3) NOT NULL,
  "actual_departure_at" TIMESTAMPTZ(3),
  "estimated_arrival_at" TIMESTAMPTZ(3) NOT NULL,
  "actual_arrival_at" TIMESTAMPTZ(3),
  "parking_location" VARCHAR(500),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "carrier_trips_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "carrier_trips_carrier_fkey"
    FOREIGN KEY ("carrier_id") REFERENCES "carriers"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "carrier_trips_carrier_departure_idx"
ON "carrier_trips"("carrier_id", "actual_departure_at");

CREATE TABLE "sea_voyage_vehicles" (
  "id" TEXT NOT NULL,
  "voyage_id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "actor_id" UUID NOT NULL,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "removed_at" TIMESTAMPTZ(3),
  CONSTRAINT "sea_voyage_vehicles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sea_voyage_vehicles_voyage_fkey"
    FOREIGN KEY ("voyage_id") REFERENCES "sea_voyages"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sea_voyage_vehicles_case_fkey"
    FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sea_voyage_vehicles_vehicle_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sea_voyage_vehicles_actor_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "employees"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "sea_voyage_vehicles_voyage_active_idx"
ON "sea_voyage_vehicles"("voyage_id", "removed_at");

CREATE INDEX "sea_voyage_vehicles_case_active_idx"
ON "sea_voyage_vehicles"("shipment_case_id", "removed_at");

CREATE UNIQUE INDEX "sea_voyage_vehicles_active_case_key"
ON "sea_voyage_vehicles"("shipment_case_id")
WHERE "removed_at" IS NULL;

CREATE UNIQUE INDEX "sea_voyage_vehicles_active_vehicle_key"
ON "sea_voyage_vehicles"("vehicle_id")
WHERE "removed_at" IS NULL;

CREATE TABLE "carrier_trip_vehicles" (
  "id" TEXT NOT NULL,
  "trip_id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "actor_id" UUID NOT NULL,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "removed_at" TIMESTAMPTZ(3),
  CONSTRAINT "carrier_trip_vehicles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "carrier_trip_vehicles_trip_fkey"
    FOREIGN KEY ("trip_id") REFERENCES "carrier_trips"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "carrier_trip_vehicles_case_fkey"
    FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "carrier_trip_vehicles_vehicle_fkey"
    FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "carrier_trip_vehicles_actor_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "employees"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "carrier_trip_vehicles_trip_active_idx"
ON "carrier_trip_vehicles"("trip_id", "removed_at");

CREATE INDEX "carrier_trip_vehicles_case_active_idx"
ON "carrier_trip_vehicles"("shipment_case_id", "removed_at");

CREATE UNIQUE INDEX "carrier_trip_vehicles_active_case_key"
ON "carrier_trip_vehicles"("shipment_case_id")
WHERE "removed_at" IS NULL;

CREATE UNIQUE INDEX "carrier_trip_vehicles_active_vehicle_key"
ON "carrier_trip_vehicles"("vehicle_id")
WHERE "removed_at" IS NULL;

CREATE TABLE "transport_legs" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "mode" "TransportMode" NOT NULL,
  "sequence" INTEGER NOT NULL,
  "sea_voyage_vehicle_id" TEXT,
  "carrier_trip_vehicle_id" TEXT,
  "started_at" TIMESTAMPTZ(3),
  "ended_at" TIMESTAMPTZ(3),
  CONSTRAINT "transport_legs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "transport_legs_case_fkey"
    FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_legs_sea_assignment_fkey"
    FOREIGN KEY ("sea_voyage_vehicle_id") REFERENCES "sea_voyage_vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_legs_road_assignment_fkey"
    FOREIGN KEY ("carrier_trip_vehicle_id") REFERENCES "carrier_trip_vehicles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "transport_legs_exactly_one_assignment"
    CHECK (
      ("mode" = 'SEA'
        AND "sea_voyage_vehicle_id" IS NOT NULL
        AND "carrier_trip_vehicle_id" IS NULL)
      OR
      ("mode" = 'ROAD'
        AND "carrier_trip_vehicle_id" IS NOT NULL
        AND "sea_voyage_vehicle_id" IS NULL)
    )
);

CREATE UNIQUE INDEX "transport_legs_case_sequence_key"
ON "transport_legs"("shipment_case_id", "sequence");

CREATE UNIQUE INDEX "transport_legs_sea_assignment_key"
ON "transport_legs"("sea_voyage_vehicle_id");

CREATE UNIQUE INDEX "transport_legs_road_assignment_key"
ON "transport_legs"("carrier_trip_vehicle_id");

CREATE UNIQUE INDEX "transport_legs_one_active_per_case_key"
ON "transport_legs"("shipment_case_id")
WHERE "ended_at" IS NULL;

CREATE INDEX "transport_legs_case_active_idx"
ON "transport_legs"("shipment_case_id", "ended_at");

CREATE FUNCTION prevent_transport_overlap()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."ended_at" IS NULL
     AND EXISTS (
       SELECT 1
       FROM "transport_legs" l
       WHERE l."shipment_case_id" = NEW."shipment_case_id"
         AND l."ended_at" IS NULL
         AND l."id" <> NEW."id"
     )
  THEN
    RAISE EXCEPTION
      'shipment case already has an active transport leg'
      USING ERRCODE = '23505';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "transport_legs_no_overlap"
BEFORE INSERT OR UPDATE ON "transport_legs"
FOR EACH ROW
EXECUTE FUNCTION prevent_transport_overlap();

CREATE FUNCTION enforce_trip_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  trip_capacity INTEGER;
  active_count INTEGER;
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

    SELECT count(*)
    INTO active_count
    FROM "carrier_trip_vehicles"
    WHERE "trip_id" = NEW."trip_id"
      AND "removed_at" IS NULL
      AND "id" <> NEW."id";

    IF active_count >= trip_capacity THEN
      RAISE EXCEPTION
        'carrier capacity exceeded'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "carrier_trip_capacity_guard"
BEFORE INSERT OR UPDATE ON "carrier_trip_vehicles"
FOR EACH ROW
EXECUTE FUNCTION enforce_trip_capacity();