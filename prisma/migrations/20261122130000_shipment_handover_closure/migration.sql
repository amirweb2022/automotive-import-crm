CREATE TYPE "ClearanceResponsibility" AS ENUM ('CUSTOMER', 'COMPANY');

ALTER TABLE "shipment_cases"
  ADD COLUMN "clearance_responsibility" "ClearanceResponsibility",
  ADD COLUMN "closed_at" TIMESTAMPTZ(3),
  ADD COLUMN "closed_by_id" UUID,
  ADD COLUMN "closure_reason" VARCHAR(1000);

ALTER TABLE "shipment_cases" ADD CONSTRAINT "shipment_cases_closed_by_id_fkey"
  FOREIGN KEY ("closed_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing clearance processes unambiguously identify company-managed cases.
UPDATE "shipment_cases" AS cases
SET "clearance_responsibility" = 'COMPANY'
WHERE EXISTS (
  SELECT 1 FROM "clearance_processes" AS processes
  WHERE processes."shipment_case_id" = cases."id"
);

CREATE TABLE "document_handovers" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "recipient_name" VARCHAR(160) NOT NULL,
  "handed_over_at" TIMESTAMPTZ(3) NOT NULL,
  "notes" VARCHAR(1000),
  "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "document_handovers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "document_handovers_shipment_case_id_key" ON "document_handovers"("shipment_case_id");
CREATE INDEX "document_handovers_handed_over_at_idx" ON "document_handovers"("handed_over_at");
ALTER TABLE "document_handovers" ADD CONSTRAINT "document_handovers_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "document_handovers" ADD CONSTRAINT "document_handovers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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
CREATE INDEX "clearance_responsibility_history_case_time_idx" ON "clearance_responsibility_history"("shipment_case_id", "occurred_at");
ALTER TABLE "clearance_responsibility_history" ADD CONSTRAINT "clearance_responsibility_history_case_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "clearance_responsibility_history" ADD CONSTRAINT "clearance_responsibility_history_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "shipment_eta_history" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "previous_value" TIMESTAMPTZ(3),
  "new_value" TIMESTAMPTZ(3) NOT NULL,
  "reason" VARCHAR(1000),
  "actor_id" UUID NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_eta_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "shipment_eta_history_case_time_idx" ON "shipment_eta_history"("shipment_case_id", "occurred_at");
ALTER TABLE "shipment_eta_history" ADD CONSTRAINT "shipment_eta_history_case_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shipment_eta_history" ADD CONSTRAINT "shipment_eta_history_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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
CREATE INDEX "shipment_parking_history_case_time_idx" ON "shipment_parking_history"("shipment_case_id", "occurred_at");
ALTER TABLE "shipment_parking_history" ADD CONSTRAINT "shipment_parking_history_case_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shipment_parking_history" ADD CONSTRAINT "shipment_parking_history_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
