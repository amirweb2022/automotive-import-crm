CREATE TYPE "CustomerType" AS ENUM ('INDIVIDUAL', 'COMPANY');

CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "type" "CustomerType" NOT NULL,
    "display_name" VARCHAR(200) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "alternate_phone" VARCHAR(30),
    "national_id" VARCHAR(40),
    "registration_number" VARCHAR(40),
    "contact_person" VARCHAR(160),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vehicle_customer_relationships" (
    "id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMPTZ(3),
    "change_reason" VARCHAR(1000),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vehicle_customer_relationships_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "customers_display_name_idx" ON "customers"("display_name");
CREATE INDEX "customers_phone_idx" ON "customers"("phone");
CREATE INDEX "customers_national_id_idx" ON "customers"("type", "national_id");
CREATE INDEX "vehicle_customer_relationships_vehicle_id_started_at_idx" ON "vehicle_customer_relationships"("vehicle_id", "started_at");
CREATE INDEX "vehicle_customer_relationships_customer_id_ended_at_idx" ON "vehicle_customer_relationships"("customer_id", "ended_at");
CREATE UNIQUE INDEX "vehicle_customer_relationships_one_active_per_vehicle" ON "vehicle_customer_relationships"("vehicle_id") WHERE "ended_at" IS NULL;

ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
