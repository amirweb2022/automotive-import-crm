CREATE TABLE "cost_categories" (
  "id" TEXT NOT NULL, "name" VARCHAR(120) NOT NULL, "is_active" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL, CONSTRAINT "cost_categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cost_categories_name_key" ON "cost_categories"("name");
CREATE INDEX "cost_categories_is_active_sort_order_idx" ON "cost_categories"("is_active","sort_order");
CREATE TABLE "vehicle_costs" (
  "id" TEXT NOT NULL, "vehicle_id" TEXT NOT NULL, "category_id" TEXT NOT NULL, "description" VARCHAR(500) NOT NULL,
  "amount" DECIMAL(20,4) NOT NULL, "currency" VARCHAR(3) NOT NULL, "incurred_at" TIMESTAMPTZ(3) NOT NULL,
  "notes" TEXT, "created_by_id" UUID NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL, CONSTRAINT "vehicle_costs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "vehicle_costs_vehicle_id_incurred_at_idx" ON "vehicle_costs"("vehicle_id","incurred_at");
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "cost_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_costs" ADD CONSTRAINT "vehicle_costs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "cost_payments" (
  "id" TEXT NOT NULL, "vehicle_cost_id" TEXT NOT NULL, "amount" DECIMAL(20,4) NOT NULL, "paid_at" TIMESTAMPTZ(3) NOT NULL,
  "reference" VARCHAR(160), "notes" TEXT, "idempotency_key" VARCHAR(100) NOT NULL, "payload_hash" CHAR(64) NOT NULL, "created_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "cost_payments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cost_payments_vehicle_cost_id_idempotency_key_key" ON "cost_payments"("vehicle_cost_id","idempotency_key");
CREATE INDEX "cost_payments_vehicle_cost_id_paid_at_idx" ON "cost_payments"("vehicle_cost_id","paid_at");
ALTER TABLE "cost_payments" ADD CONSTRAINT "cost_payments_vehicle_cost_id_fkey" FOREIGN KEY ("vehicle_cost_id") REFERENCES "vehicle_costs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cost_payments" ADD CONSTRAINT "cost_payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "cost_history" (
  "id" TEXT NOT NULL, "vehicle_cost_id" TEXT NOT NULL, "actor_id" UUID NOT NULL, "action" VARCHAR(40) NOT NULL,
  "reason" VARCHAR(1000) NOT NULL, "before_data" JSONB, "after_data" JSONB,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "cost_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "cost_history_vehicle_cost_id_occurred_at_idx" ON "cost_history"("vehicle_cost_id","occurred_at");
ALTER TABLE "cost_history" ADD CONSTRAINT "cost_history_vehicle_cost_id_fkey" FOREIGN KEY ("vehicle_cost_id") REFERENCES "vehicle_costs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cost_history" ADD CONSTRAINT "cost_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
