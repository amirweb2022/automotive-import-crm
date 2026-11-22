CREATE TYPE "SmsEventStatus" AS ENUM ('PENDING', 'SKIPPED', 'FAILED', 'SENT');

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
CREATE UNIQUE INDEX "sms_templates_event_type_version_key" ON "sms_templates"("event_type", "version");
CREATE INDEX "sms_templates_event_type_is_active_idx" ON "sms_templates"("event_type", "is_active");
CREATE UNIQUE INDEX "sms_templates_one_active_per_event_type_key" ON "sms_templates"("event_type") WHERE "is_active" = true;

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
CREATE UNIQUE INDEX "sms_events_idempotency_key_key" ON "sms_events"("idempotency_key");
CREATE UNIQUE INDEX "sms_events_status_history_id_event_type_key" ON "sms_events"("status_history_id", "event_type");
CREATE INDEX "sms_events_created_at_idx" ON "sms_events"("created_at");
CREATE INDEX "sms_events_status_created_at_idx" ON "sms_events"("status", "created_at");
CREATE INDEX "sms_events_event_type_created_at_idx" ON "sms_events"("event_type", "created_at");
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sms_events" ADD CONSTRAINT "sms_events_status_history_id_fkey" FOREIGN KEY ("status_history_id") REFERENCES "shipment_status_history"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "sms_attempts" (
  "id" TEXT NOT NULL,
  "sms_event_id" TEXT NOT NULL,
  "provider_name" VARCHAR(120),
  "status" VARCHAR(40) NOT NULL,
  "error_message" VARCHAR(1000),
  "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sms_attempts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "sms_attempts_sms_event_id_attempted_at_idx" ON "sms_attempts"("sms_event_id", "attempted_at");
ALTER TABLE "sms_attempts" ADD CONSTRAINT "sms_attempts_sms_event_id_fkey" FOREIGN KEY ("sms_event_id") REFERENCES "sms_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
