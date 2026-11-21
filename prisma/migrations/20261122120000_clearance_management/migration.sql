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
CREATE INDEX "clearance_step_definitions_is_active_sort_order_idx" ON "clearance_step_definitions"("is_active", "sort_order");

CREATE TABLE "clearance_processes" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "assigned_employee_id" UUID,
  "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  "notes" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "clearance_processes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "clearance_processes_shipment_case_id_key" ON "clearance_processes"("shipment_case_id");
CREATE INDEX "clearance_processes_assigned_employee_id_completed_at_idx" ON "clearance_processes"("assigned_employee_id", "completed_at");
ALTER TABLE "clearance_processes" ADD CONSTRAINT "clearance_processes_shipment_case_id_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "clearance_processes" ADD CONSTRAINT "clearance_processes_assigned_employee_id_fkey" FOREIGN KEY ("assigned_employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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
CREATE UNIQUE INDEX "clearance_step_progress_process_definition_key" ON "clearance_step_progress"("clearance_process_id", "step_definition_id");
CREATE INDEX "clearance_step_progress_process_sort_order_idx" ON "clearance_step_progress"("clearance_process_id", "sort_order");
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_process_fkey" FOREIGN KEY ("clearance_process_id") REFERENCES "clearance_processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_definition_fkey" FOREIGN KEY ("step_definition_id") REFERENCES "clearance_step_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "clearance_step_progress" ADD CONSTRAINT "clearance_step_progress_employee_fkey" FOREIGN KEY ("completed_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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
CREATE INDEX "clearance_history_process_occurred_at_idx" ON "clearance_history"("clearance_process_id", "occurred_at");
ALTER TABLE "clearance_history" ADD CONSTRAINT "clearance_history_process_fkey" FOREIGN KEY ("clearance_process_id") REFERENCES "clearance_processes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "clearance_history" ADD CONSTRAINT "clearance_history_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Permit the PRD-approved company-clearance transitions in the existing status enum.
-- The enum already contains both values, so the transition graph remains an application invariant.
