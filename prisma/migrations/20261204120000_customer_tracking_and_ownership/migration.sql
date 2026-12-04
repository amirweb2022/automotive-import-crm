ALTER TABLE "customers" ALTER COLUMN "phone" DROP NOT NULL;
ALTER TABLE "customers" ADD COLUMN "tracking_token" VARCHAR(64);
UPDATE "customers" SET "tracking_token" = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') WHERE "tracking_token" IS NULL;
ALTER TABLE "customers" ALTER COLUMN "tracking_token" SET NOT NULL;
CREATE UNIQUE INDEX "customers_tracking_token_key" ON "customers"("tracking_token");

CREATE TABLE "vehicle_ownership_history" (
  "id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "owner_id" TEXT NOT NULL,
  "previous_owner_id" TEXT,
  "effective_at" DATE NOT NULL,
  "registered_by_id" UUID NOT NULL,
  "notes" VARCHAR(1000),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vehicle_ownership_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_ownership_history_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_ownership_history_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_ownership_history_previous_owner_id_fkey" FOREIGN KEY ("previous_owner_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_ownership_history_registered_by_id_fkey" FOREIGN KEY ("registered_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "vehicle_ownership_history_vehicle_id_effective_at_idx" ON "vehicle_ownership_history"("vehicle_id", "effective_at");
CREATE INDEX "vehicle_ownership_history_owner_id_effective_at_idx" ON "vehicle_ownership_history"("owner_id", "effective_at");

ALTER TABLE "vehicle_import_batches" ADD COLUMN "vessel_name" VARCHAR(160) NOT NULL DEFAULT 'Unknown vessel';
ALTER TABLE "vehicle_import_batches" ALTER COLUMN "vessel_name" DROP DEFAULT;
ALTER TABLE "vehicle_import_batches" ADD COLUMN "cost_currency" VARCHAR(3);
ALTER TABLE "vehicle_import_batches" ADD COLUMN "vessel_shipment_id" TEXT;
ALTER TABLE "vehicle_import_rows" ADD COLUMN "import_data" JSONB;

CREATE TYPE "VesselShipmentStatus" AS ENUM ('PREPARING', 'LOADED_ON_VESSEL', 'AT_SEA', 'ARRIVED_AT_BANDAR_LENGEH');
CREATE TABLE "vessel_shipments" (
 "id" TEXT NOT NULL, "identifier" VARCHAR(32) NOT NULL, "vessel_name" VARCHAR(160) NOT NULL,
 "status" "VesselShipmentStatus" NOT NULL DEFAULT 'PREPARING', "created_by_id" UUID NOT NULL,
 "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT "vessel_shipments_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "vessel_shipments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "vessel_shipments_identifier_key" ON "vessel_shipments"("identifier");
CREATE INDEX "vessel_shipments_status_created_at_idx" ON "vessel_shipments"("status", "created_at");
CREATE TABLE "vessel_shipment_case_assignments" (
 "id" TEXT NOT NULL, "vessel_shipment_id" TEXT NOT NULL, "shipment_case_id" TEXT NOT NULL,
 "assigned_by_id" UUID NOT NULL, "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "arrived_at" TIMESTAMPTZ(3),
 CONSTRAINT "vessel_shipment_case_assignments_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "vessel_shipment_case_assignments_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "vessel_shipment_case_assignments_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "vessel_shipment_case_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "vessel_shipment_case_assignments_vessel_shipment_id_shipment_case_id_key" ON "vessel_shipment_case_assignments"("vessel_shipment_id", "shipment_case_id");
CREATE INDEX "vessel_shipment_case_assignments_shipment_case_id_arrived_at_idx" ON "vessel_shipment_case_assignments"("shipment_case_id", "arrived_at");
ALTER TABLE "vehicle_import_batches" ADD CONSTRAINT "vehicle_import_batches_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "vessel_shipment_status_history" (
 "id" TEXT NOT NULL, "vessel_shipment_id" TEXT NOT NULL, "from_status" "VesselShipmentStatus", "to_status" "VesselShipmentStatus" NOT NULL,
 "actor_id" UUID NOT NULL, "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "vessel_shipment_status_history_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "vessel_shipment_status_history_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "vessel_shipment_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "vessel_shipment_status_history_vessel_shipment_id_occurred_at_idx" ON "vessel_shipment_status_history"("vessel_shipment_id", "occurred_at");
ALTER TABLE "shipment_cases" ADD COLUMN "port_entry_at" DATE;
ALTER TABLE "shipment_cases" ADD COLUMN "destination" VARCHAR(120);
CREATE UNIQUE INDEX "vessel_shipment_case_assignments_one_active_case_idx" ON "vessel_shipment_case_assignments"("shipment_case_id") WHERE "arrived_at" IS NULL;
