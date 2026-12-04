BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "EmployeeRole" AS ENUM ('ADMIN', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "VehicleImportBatchStatus" AS ENUM ('PREVIEWED', 'PROCESSING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "VehicleImportClassification" AS ENUM ('VALID', 'INVALID', 'DUPLICATE_IN_FILE', 'DUPLICATE_IN_DATABASE', 'SUFFIX_COLLISION');

-- CreateEnum
CREATE TYPE "VehicleImportOutcome" AS ENUM ('PENDING', 'PROCESSING', 'IMPORTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ShipmentLifecycle" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "ClearanceResponsibility" AS ENUM ('CUSTOMER', 'COMPANY');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('RECEIVED_IN_DUBAI', 'LOADED_ON_VESSEL', 'AT_SEA', 'UNLOADED_AT_LENGEH', 'WAITING_FOR_CARRIER', 'IN_TRANSIT_TO_DESTINATION', 'ARRIVED_BEHIND_FENCE', 'IN_CLEARANCE', 'CLEARED');

-- CreateEnum
CREATE TYPE "TransportMode" AS ENUM ('SEA', 'ROAD');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('INDIVIDUAL', 'COMPANY');

-- CreateEnum
CREATE TYPE "SmsEventStatus" AS ENUM ('PENDING', 'SKIPPED', 'FAILED', 'SENT');

-- CreateEnum
CREATE TYPE "VesselShipmentStatus" AS ENUM ('PREPARING', 'LOADED_ON_VESSEL', 'AT_SEA', 'ARRIVED_AT_BANDAR_LENGEH');

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "username" VARCHAR(80) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "EmployeeRole" NOT NULL DEFAULT 'EMPLOYEE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "last_login_at" TIMESTAMPTZ(3),

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "record_deletions" (
    "id" TEXT NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" VARCHAR(80) NOT NULL,
    "actor_id" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "record_deletions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identifier_counters" (
    "scope" VARCHAR(32) NOT NULL,
    "value" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "identifier_counters_pkey" PRIMARY KEY ("scope")
);

-- CreateTable
CREATE TABLE "employee_sessions" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "employee_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "key" VARCHAR(64) NOT NULL,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "blocked_until" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "vin" VARCHAR(17) NOT NULL,
    "manufacturer" VARCHAR(100),
    "model" VARCHAR(100),
    "model_year" INTEGER,
    "exterior_color" VARCHAR(60),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_import_batches" (
    "id" TEXT NOT NULL,
    "filename" VARCHAR(255) NOT NULL,
    "vessel_name" VARCHAR(160) NOT NULL,
    "cost_currency" VARCHAR(3),
    "vessel_shipment_id" TEXT,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ(3),
    "processing_started_at" TIMESTAMPTZ(3),
    "total_rows" INTEGER NOT NULL,
    "imported_rows" INTEGER NOT NULL DEFAULT 0,
    "skipped_rows" INTEGER NOT NULL DEFAULT 0,
    "failed_rows" INTEGER NOT NULL DEFAULT 0,
    "rejected_rows" INTEGER NOT NULL DEFAULT 0,
    "status" "VehicleImportBatchStatus" NOT NULL DEFAULT 'PREVIEWED',
    "preview_token_hash" CHAR(64),

    CONSTRAINT "vehicle_import_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_import_rows" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "excel_row_number" INTEGER NOT NULL,
    "vin" VARCHAR(17),
    "vehicle_data" JSONB,
    "import_data" JSONB,
    "classification" "VehicleImportClassification" NOT NULL,
    "outcome" "VehicleImportOutcome" NOT NULL DEFAULT 'PENDING',
    "errors" JSONB,
    "vehicle_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_categories" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cost_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_costs" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "incurred_at" DATE NOT NULL,
    "notes" TEXT,
    "creation_idempotency_key" VARCHAR(100),
    "creation_payload_hash" CHAR(64),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vehicle_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_payments" (
    "id" TEXT NOT NULL,
    "vehicle_cost_id" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "paid_at" DATE NOT NULL,
    "reference" VARCHAR(160),
    "notes" TEXT,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "payload_hash" CHAR(64) NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_history" (
    "id" TEXT NOT NULL,
    "vehicle_cost_id" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(40) NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "before_data" JSONB,
    "after_data" JSONB,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cost_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_cases" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "vehicle_assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vehicle_assigned_by_id" UUID,
    "split_from_case_id" TEXT,
    "lifecycle" "ShipmentLifecycle" NOT NULL DEFAULT 'OPEN',
    "status" "ShipmentStatus" NOT NULL DEFAULT 'RECEIVED_IN_DUBAI',
    "estimated_arrival_at" DATE,
    "port_entry_at" DATE,
    "destination" VARCHAR(120),
    "clearance_responsibility" "ClearanceResponsibility",
    "closed_at" TIMESTAMPTZ(3),
    "closed_by_id" UUID,
    "closure_reason" VARCHAR(1000),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "shipment_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_handovers" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "recipient_name" VARCHAR(160) NOT NULL,
    "handed_over_at" DATE NOT NULL,
    "notes" VARCHAR(1000),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_responsibility_history" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "previous_value" "ClearanceResponsibility",
    "new_value" "ClearanceResponsibility" NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "actor_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clearance_responsibility_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_eta_history" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "previous_value" DATE,
    "new_value" DATE NOT NULL,
    "reason" VARCHAR(1000),
    "actor_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_eta_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_parking_history" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "previous_value" VARCHAR(500),
    "new_value" VARCHAR(500) NOT NULL,
    "reason" VARCHAR(1000),
    "actor_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_parking_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_case_lifecycle_history" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "from_lifecycle" "ShipmentLifecycle",
    "to_lifecycle" "ShipmentLifecycle" NOT NULL,
    "reason" VARCHAR(1000),
    "actor_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_case_lifecycle_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "type" "CustomerType" NOT NULL,
    "display_name" VARCHAR(200) NOT NULL,
    "phone" VARCHAR(30),
    "tracking_token" VARCHAR(64) NOT NULL,
    "alternate_phone" VARCHAR(30),
    "national_id" VARCHAR(40),
    "registration_number" VARCHAR(40),
    "contact_person" VARCHAR(160),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

-- CreateTable
CREATE TABLE "vehicle_ownership_history" (
    "id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "previous_owner_id" TEXT,
    "effective_at" DATE NOT NULL,
    "registered_by_id" UUID NOT NULL,
    "notes" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_ownership_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_status_history" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "from_status" "ShipmentStatus",
    "to_status" "ShipmentStatus" NOT NULL,
    "actor_id" UUID NOT NULL,
    "reason" VARCHAR(1000),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_templates" (
    "id" TEXT NOT NULL,
    "event_type" "ShipmentStatus" NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_events" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "status_history_id" TEXT,
    "event_type" "ShipmentStatus" NOT NULL,
    "recipient_phone" VARCHAR(40),
    "rendered_message" VARCHAR(1000),
    "template_version" INTEGER,
    "status" "SmsEventStatus" NOT NULL DEFAULT 'PENDING',
    "skip_reason" VARCHAR(500),
    "failure_reason" VARCHAR(1000),
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sms_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_attempts" (
    "id" TEXT NOT NULL,
    "sms_event_id" TEXT NOT NULL,
    "provider_name" VARCHAR(120),
    "status" VARCHAR(40) NOT NULL,
    "error_message" VARCHAR(1000),
    "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_step_definitions" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "clearance_step_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_processes" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "assigned_employee_id" UUID,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "clearance_processes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_step_progress" (
    "id" TEXT NOT NULL,
    "clearance_process_id" TEXT NOT NULL,
    "step_definition_id" TEXT NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL,
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "completed_by_id" UUID,
    "notes" TEXT,

    CONSTRAINT "clearance_step_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clearance_history" (
    "id" TEXT NOT NULL,
    "clearance_process_id" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(60) NOT NULL,
    "step_progress_id" TEXT,
    "details" JSONB,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clearance_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vessel_shipments" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "vessel_name" VARCHAR(160) NOT NULL,
    "status" "VesselShipmentStatus" NOT NULL DEFAULT 'PREPARING',
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vessel_shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vessel_shipment_case_assignments" (
    "id" TEXT NOT NULL,
    "vessel_shipment_id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "assigned_by_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "arrived_at" TIMESTAMPTZ(3),

    CONSTRAINT "vessel_shipment_case_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vessel_shipment_status_history" (
    "id" TEXT NOT NULL,
    "vessel_shipment_id" TEXT NOT NULL,
    "from_status" "VesselShipmentStatus",
    "to_status" "VesselShipmentStatus" NOT NULL,
    "actor_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vessel_shipment_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sea_voyages" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(80) NOT NULL,
    "vessel_name" VARCHAR(160) NOT NULL,
    "origin_port" VARCHAR(120) NOT NULL DEFAULT 'Dubai',
    "destination_port" VARCHAR(120) NOT NULL DEFAULT 'Bandar Lengeh',
    "estimated_departure_at" DATE NOT NULL,
    "actual_departure_at" DATE,
    "estimated_arrival_at" DATE NOT NULL,
    "actual_arrival_at" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sea_voyages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

    CONSTRAINT "carriers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_trips" (
    "id" TEXT NOT NULL,
    "identifier" VARCHAR(32) NOT NULL,
    "carrier_id" TEXT NOT NULL,
    "origin" VARCHAR(120) NOT NULL DEFAULT 'Bandar Lengeh',
    "destination" VARCHAR(120) NOT NULL,
    "planned_departure_at" DATE NOT NULL,
    "actual_departure_at" DATE,
    "estimated_arrival_at" DATE NOT NULL,
    "actual_arrival_at" DATE,
    "parking_location" VARCHAR(500),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "carrier_trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_legs" (
    "id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "mode" "TransportMode" NOT NULL,
    "sequence" INTEGER NOT NULL,
    "sea_voyage_assignment_id" TEXT,
    "carrier_trip_assignment_id" TEXT,
    "started_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "transport_legs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sea_voyage_case_assignments" (
    "id" TEXT NOT NULL,
    "voyage_id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMPTZ(3),

    CONSTRAINT "sea_voyage_case_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_trip_case_assignments" (
    "id" TEXT NOT NULL,
    "trip_id" TEXT NOT NULL,
    "shipment_case_id" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMPTZ(3),

    CONSTRAINT "carrier_trip_case_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employees_username_key" ON "employees"("username");

-- CreateIndex
CREATE INDEX "record_deletions_entity_time_idx" ON "record_deletions"("entity_type", "entity_id", "occurred_at");

-- CreateIndex
CREATE INDEX "record_deletions_actor_time_idx" ON "record_deletions"("actor_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "employee_sessions_token_hash_key" ON "employee_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "employee_sessions_employee_id_expires_at_idx" ON "employee_sessions"("employee_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_identifier_key" ON "vehicles"("identifier");

-- CreateIndex
CREATE INDEX "vehicles_manufacturer_model_idx" ON "vehicles"("manufacturer", "model");

-- CreateIndex
CREATE INDEX "vehicles_vin_idx" ON "vehicles"("vin");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_import_batches_preview_token_hash_key" ON "vehicle_import_batches"("preview_token_hash");

-- CreateIndex
CREATE INDEX "vehicle_import_batches_created_at_idx" ON "vehicle_import_batches"("created_at");

-- CreateIndex
CREATE INDEX "vehicle_import_rows_batch_id_classification_idx" ON "vehicle_import_rows"("batch_id", "classification");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_import_rows_batch_id_excel_row_number_key" ON "vehicle_import_rows"("batch_id", "excel_row_number");

-- CreateIndex
CREATE UNIQUE INDEX "cost_categories_name_key" ON "cost_categories"("name");

-- CreateIndex
CREATE INDEX "cost_categories_is_active_sort_order_idx" ON "cost_categories"("is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_costs_identifier_key" ON "vehicle_costs"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_costs_creation_idempotency_key_key" ON "vehicle_costs"("creation_idempotency_key");

-- CreateIndex
CREATE INDEX "vehicle_costs_vehicle_id_incurred_at_idx" ON "vehicle_costs"("vehicle_id", "incurred_at");

-- CreateIndex
CREATE INDEX "cost_payments_vehicle_cost_id_paid_at_idx" ON "cost_payments"("vehicle_cost_id", "paid_at");

-- CreateIndex
CREATE UNIQUE INDEX "cost_payments_vehicle_cost_id_idempotency_key_key" ON "cost_payments"("vehicle_cost_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "cost_history_vehicle_cost_id_occurred_at_idx" ON "cost_history"("vehicle_cost_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "shipment_cases_identifier_key" ON "shipment_cases"("identifier");

-- CreateIndex
CREATE INDEX "shipment_cases_vehicle_id_lifecycle_idx" ON "shipment_cases"("vehicle_id", "lifecycle");

-- CreateIndex
CREATE INDEX "shipment_cases_split_from_case_id_idx" ON "shipment_cases"("split_from_case_id");

-- CreateIndex
CREATE INDEX "document_handovers_handed_over_at_idx" ON "document_handovers"("handed_over_at");

-- CreateIndex
CREATE UNIQUE INDEX "document_handovers_shipment_case_id_key" ON "document_handovers"("shipment_case_id");

-- CreateIndex
CREATE INDEX "clearance_responsibility_history_shipment_case_id_occurred__idx" ON "clearance_responsibility_history"("shipment_case_id", "occurred_at");

-- CreateIndex
CREATE INDEX "shipment_eta_history_shipment_case_id_occurred_at_idx" ON "shipment_eta_history"("shipment_case_id", "occurred_at");

-- CreateIndex
CREATE INDEX "shipment_parking_history_shipment_case_id_occurred_at_idx" ON "shipment_parking_history"("shipment_case_id", "occurred_at");

-- CreateIndex
CREATE INDEX "shipment_case_lifecycle_history_shipment_case_id_occurred_a_idx" ON "shipment_case_lifecycle_history"("shipment_case_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "customers_identifier_key" ON "customers"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "customers_tracking_token_key" ON "customers"("tracking_token");

-- CreateIndex
CREATE INDEX "customers_display_name_idx" ON "customers"("display_name");

-- CreateIndex
CREATE INDEX "customers_phone_idx" ON "customers"("phone");

-- CreateIndex
CREATE INDEX "customers_national_id_idx" ON "customers"("type", "national_id");

-- CreateIndex
CREATE INDEX "vehicle_customer_relationships_vehicle_id_started_at_idx" ON "vehicle_customer_relationships"("vehicle_id", "started_at");

-- CreateIndex
CREATE INDEX "vehicle_customer_relationships_customer_id_ended_at_idx" ON "vehicle_customer_relationships"("customer_id", "ended_at");

-- CreateIndex
CREATE INDEX "vehicle_ownership_history_vehicle_id_effective_at_idx" ON "vehicle_ownership_history"("vehicle_id", "effective_at");

-- CreateIndex
CREATE INDEX "vehicle_ownership_history_owner_id_effective_at_idx" ON "vehicle_ownership_history"("owner_id", "effective_at");

-- CreateIndex
CREATE INDEX "shipment_status_history_shipment_case_id_occurred_at_idx" ON "shipment_status_history"("shipment_case_id", "occurred_at");

-- CreateIndex
CREATE INDEX "sms_templates_event_type_is_active_idx" ON "sms_templates"("event_type", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "sms_templates_event_type_version_key" ON "sms_templates"("event_type", "version");

-- CreateIndex
CREATE UNIQUE INDEX "sms_events_idempotency_key_key" ON "sms_events"("idempotency_key");

-- CreateIndex
CREATE INDEX "sms_events_created_at_idx" ON "sms_events"("created_at");

-- CreateIndex
CREATE INDEX "sms_events_status_created_at_idx" ON "sms_events"("status", "created_at");

-- CreateIndex
CREATE INDEX "sms_events_event_type_created_at_idx" ON "sms_events"("event_type", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "sms_events_status_history_id_event_type_vehicle_id_key" ON "sms_events"("status_history_id", "event_type", "vehicle_id");

-- CreateIndex
CREATE INDEX "sms_attempts_sms_event_id_attempted_at_idx" ON "sms_attempts"("sms_event_id", "attempted_at");

-- CreateIndex
CREATE INDEX "clearance_step_definitions_is_active_sort_order_idx" ON "clearance_step_definitions"("is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "clearance_processes_identifier_key" ON "clearance_processes"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "clearance_processes_shipment_case_id_key" ON "clearance_processes"("shipment_case_id");

-- CreateIndex
CREATE INDEX "clearance_processes_assigned_employee_id_completed_at_idx" ON "clearance_processes"("assigned_employee_id", "completed_at");

-- CreateIndex
CREATE INDEX "clearance_step_progress_clearance_process_id_sort_order_idx" ON "clearance_step_progress"("clearance_process_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "clearance_step_progress_clearance_process_id_step_definitio_key" ON "clearance_step_progress"("clearance_process_id", "step_definition_id");

-- CreateIndex
CREATE INDEX "clearance_history_clearance_process_id_occurred_at_idx" ON "clearance_history"("clearance_process_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "vessel_shipments_identifier_key" ON "vessel_shipments"("identifier");

-- CreateIndex
CREATE INDEX "vessel_shipments_status_created_at_idx" ON "vessel_shipments"("status", "created_at");

-- CreateIndex
CREATE INDEX "vessel_shipment_case_assignments_shipment_case_id_arrived_a_idx" ON "vessel_shipment_case_assignments"("shipment_case_id", "arrived_at");

-- CreateIndex
CREATE UNIQUE INDEX "vessel_shipment_case_assignments_vessel_shipment_id_shipmen_key" ON "vessel_shipment_case_assignments"("vessel_shipment_id", "shipment_case_id");

-- CreateIndex
CREATE INDEX "vessel_shipment_status_history_vessel_shipment_id_occurred__idx" ON "vessel_shipment_status_history"("vessel_shipment_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "sea_voyages_identifier_key" ON "sea_voyages"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "carriers_identifier_key" ON "carriers"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "carriers_registration_plate_key" ON "carriers"("registration_plate");

-- CreateIndex
CREATE UNIQUE INDEX "carrier_trips_identifier_key" ON "carrier_trips"("identifier");

-- CreateIndex
CREATE INDEX "carrier_trips_carrier_id_actual_departure_at_idx" ON "carrier_trips"("carrier_id", "actual_departure_at");

-- CreateIndex
CREATE UNIQUE INDEX "transport_legs_sea_voyage_assignment_id_key" ON "transport_legs"("sea_voyage_assignment_id");

-- CreateIndex
CREATE UNIQUE INDEX "transport_legs_carrier_trip_assignment_id_key" ON "transport_legs"("carrier_trip_assignment_id");

-- CreateIndex
CREATE INDEX "transport_legs_shipment_case_id_ended_at_idx" ON "transport_legs"("shipment_case_id", "ended_at");

-- CreateIndex
CREATE UNIQUE INDEX "transport_legs_shipment_case_id_sequence_key" ON "transport_legs"("shipment_case_id", "sequence");

-- CreateIndex
CREATE INDEX "sea_voyage_case_assignments_voyage_id_removed_at_idx" ON "sea_voyage_case_assignments"("voyage_id", "removed_at");

-- CreateIndex
CREATE INDEX "sea_voyage_case_assignments_shipment_case_id_removed_at_idx" ON "sea_voyage_case_assignments"("shipment_case_id", "removed_at");

-- CreateIndex
CREATE INDEX "carrier_trip_case_assignments_trip_id_removed_at_idx" ON "carrier_trip_case_assignments"("trip_id", "removed_at");

-- CreateIndex
CREATE INDEX "carrier_trip_case_assignments_shipment_case_id_removed_at_idx" ON "carrier_trip_case_assignments"("shipment_case_id", "removed_at");

-- AddForeignKey
ALTER TABLE "record_deletions" ADD CONSTRAINT "record_deletions_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_sessions" ADD CONSTRAINT "employee_sessions_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_import_batches" ADD CONSTRAINT "vehicle_import_batches_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_import_batches" ADD CONSTRAINT "vehicle_import_batches_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_import_rows" ADD CONSTRAINT "vehicle_import_rows_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "vehicle_import_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_import_rows" ADD CONSTRAINT "vehicle_import_rows_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "cost_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_payments" ADD CONSTRAINT "cost_payments_vehicle_cost_id_fkey" FOREIGN KEY ("vehicle_cost_id") REFERENCES "vehicle_costs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_payments" ADD CONSTRAINT "cost_payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_history" ADD CONSTRAINT "cost_history_vehicle_cost_id_fkey" FOREIGN KEY ("vehicle_cost_id") REFERENCES "vehicle_costs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_history" ADD CONSTRAINT "cost_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_cases" ADD CONSTRAINT "shipment_cases_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_cases" ADD CONSTRAINT "shipment_cases_vehicle_assigned_by_id_fkey" FOREIGN KEY ("vehicle_assigned_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_cases" ADD CONSTRAINT "shipment_cases_split_from_case_id_fkey" FOREIGN KEY ("split_from_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_cases" ADD CONSTRAINT "shipment_cases_closed_by_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_handovers" ADD CONSTRAINT "document_handovers_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_handovers" ADD CONSTRAINT "document_handovers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_responsibility_history" ADD CONSTRAINT "clearance_responsibility_history_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_responsibility_history" ADD CONSTRAINT "clearance_responsibility_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_eta_history" ADD CONSTRAINT "shipment_eta_history_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_eta_history" ADD CONSTRAINT "shipment_eta_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_parking_history" ADD CONSTRAINT "shipment_parking_history_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_parking_history" ADD CONSTRAINT "shipment_parking_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_case_lifecycle_history" ADD CONSTRAINT "shipment_case_lifecycle_history_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_case_lifecycle_history" ADD CONSTRAINT "shipment_case_lifecycle_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_customer_relationships" ADD CONSTRAINT "vehicle_customer_relationships_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_ownership_history" ADD CONSTRAINT "vehicle_ownership_history_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_ownership_history" ADD CONSTRAINT "vehicle_ownership_history_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_ownership_history" ADD CONSTRAINT "vehicle_ownership_history_previous_owner_id_fkey" FOREIGN KEY ("previous_owner_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_ownership_history" ADD CONSTRAINT "vehicle_ownership_history_registered_by_id_fkey" FOREIGN KEY ("registered_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_status_history" ADD CONSTRAINT "shipment_status_history_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_status_history" ADD CONSTRAINT "shipment_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_status_history_id_fkey" FOREIGN KEY ("status_history_id") REFERENCES "shipment_status_history"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_attempts" ADD CONSTRAINT "sms_attempts_sms_event_id_fkey" FOREIGN KEY ("sms_event_id") REFERENCES "sms_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_processes" ADD CONSTRAINT "clearance_processes_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_processes" ADD CONSTRAINT "clearance_processes_assigned_employee_id_fkey" FOREIGN KEY ("assigned_employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_clearance_process_id_fkey" FOREIGN KEY ("clearance_process_id") REFERENCES "clearance_processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_step_definition_id_fkey" FOREIGN KEY ("step_definition_id") REFERENCES "clearance_step_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_completed_by_id_fkey" FOREIGN KEY ("completed_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_history" ADD CONSTRAINT "clearance_history_clearance_process_id_fkey" FOREIGN KEY ("clearance_process_id") REFERENCES "clearance_processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clearance_history" ADD CONSTRAINT "clearance_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipments" ADD CONSTRAINT "vessel_shipments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipment_case_assignments" ADD CONSTRAINT "vessel_shipment_case_assignments_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipment_case_assignments" ADD CONSTRAINT "vessel_shipment_case_assignments_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipment_case_assignments" ADD CONSTRAINT "vessel_shipment_case_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipment_status_history" ADD CONSTRAINT "vessel_shipment_status_history_vessel_shipment_id_fkey" FOREIGN KEY ("vessel_shipment_id") REFERENCES "vessel_shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vessel_shipment_status_history" ADD CONSTRAINT "vessel_shipment_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_trips" ADD CONSTRAINT "carrier_trips_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "carriers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_legs" ADD CONSTRAINT "transport_legs_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_legs" ADD CONSTRAINT "transport_legs_sea_voyage_assignment_id_fkey" FOREIGN KEY ("sea_voyage_assignment_id") REFERENCES "sea_voyage_case_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transport_legs" ADD CONSTRAINT "transport_legs_carrier_trip_assignment_id_fkey" FOREIGN KEY ("carrier_trip_assignment_id") REFERENCES "carrier_trip_case_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sea_voyage_case_assignments" ADD CONSTRAINT "sea_voyage_case_assignments_voyage_id_fkey" FOREIGN KEY ("voyage_id") REFERENCES "sea_voyages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sea_voyage_case_assignments" ADD CONSTRAINT "sea_voyage_case_assignments_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sea_voyage_case_assignments" ADD CONSTRAINT "sea_voyage_case_assignments_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_trip_case_assignments" ADD CONSTRAINT "carrier_trip_case_assignments_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "carrier_trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_trip_case_assignments" ADD CONSTRAINT "carrier_trip_case_assignments_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_trip_case_assignments" ADD CONSTRAINT "carrier_trip_case_assignments_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Invariants represented by partial indexes and trigger functions in the
-- historical Prisma migrations (not expressible in schema.prisma).
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_identifier_format"
  CHECK (char_length("vin") = 17 OR (char_length("vin") = 6 AND "vin" ~ '^[0-9]{6}$'));
ALTER TABLE "identifier_counters" ADD CONSTRAINT "identifier_counters_value_nonnegative" CHECK ("value" >= 0);
ALTER TABLE "carriers" ADD CONSTRAINT "carriers_capacity_positive" CHECK ("capacity" > 0);
ALTER TABLE "transport_legs" ADD CONSTRAINT "transport_legs_exactly_one_assignment"
  CHECK (("mode" = 'SEA' AND "sea_voyage_assignment_id" IS NOT NULL AND "carrier_trip_assignment_id" IS NULL)
      OR ("mode" = 'ROAD' AND "carrier_trip_assignment_id" IS NOT NULL AND "sea_voyage_assignment_id" IS NULL));
CREATE UNIQUE INDEX "vehicle_customer_relationships_one_active_per_vehicle"
  ON "vehicle_customer_relationships" ("vehicle_id") WHERE "ended_at" IS NULL;
CREATE UNIQUE INDEX "shipment_cases_one_open_per_vehicle"
  ON "shipment_cases" ("vehicle_id") WHERE "lifecycle" = 'OPEN';
CREATE UNIQUE INDEX "vessel_shipment_case_assignments_one_active_case_idx"
  ON "vessel_shipment_case_assignments" ("shipment_case_id") WHERE "arrived_at" IS NULL;
CREATE UNIQUE INDEX "sea_voyage_case_assignments_active_case_key"
  ON "sea_voyage_case_assignments" ("shipment_case_id") WHERE "removed_at" IS NULL;
CREATE UNIQUE INDEX "carrier_trip_case_assignments_active_case_key"
  ON "carrier_trip_case_assignments" ("shipment_case_id") WHERE "removed_at" IS NULL;
CREATE UNIQUE INDEX "transport_legs_one_active_per_case_key"
  ON "transport_legs" ("shipment_case_id") WHERE "ended_at" IS NULL;
CREATE UNIQUE INDEX "sms_templates_one_active_per_event_type_key"
  ON "sms_templates" ("event_type") WHERE "is_active" = true;

CREATE FUNCTION prevent_transport_overlap()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."ended_at" IS NULL AND EXISTS (
    SELECT 1 FROM "transport_legs" l
    WHERE l."shipment_case_id" = NEW."shipment_case_id"
      AND l."ended_at" IS NULL AND l."id" <> NEW."id"
  ) THEN
    RAISE EXCEPTION 'shipment case already has an active transport leg' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "transport_legs_no_overlap"
BEFORE INSERT OR UPDATE ON "transport_legs"
FOR EACH ROW EXECUTE FUNCTION prevent_transport_overlap();

CREATE FUNCTION enforce_trip_capacity()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE trip_capacity INTEGER; active_case_count INTEGER;
BEGIN
  IF NEW."removed_at" IS NULL THEN
    PERFORM 1 FROM "carrier_trips" WHERE "id" = NEW."trip_id" FOR UPDATE;
    SELECT c."capacity" INTO trip_capacity
    FROM "carrier_trips" t JOIN "carriers" c ON c."id" = t."carrier_id"
    WHERE t."id" = NEW."trip_id";
    SELECT count(*) INTO active_case_count FROM "carrier_trip_case_assignments" a
    WHERE a."trip_id" = NEW."trip_id" AND a."removed_at" IS NULL AND a."id" <> NEW."id";
    IF active_case_count + 1 > trip_capacity THEN
      RAISE EXCEPTION 'carrier capacity exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "carrier_trip_capacity_guard"
BEFORE INSERT OR UPDATE ON "carrier_trip_case_assignments"
FOR EACH ROW EXECUTE FUNCTION enforce_trip_capacity();

COMMIT;
