CREATE TABLE "shipment_case_lifecycle_history" (
  "id" TEXT NOT NULL,
  "shipment_case_id" TEXT NOT NULL,
  "from_lifecycle" "ShipmentLifecycle",
  "to_lifecycle" "ShipmentLifecycle" NOT NULL,
  "reason" VARCHAR(1000),
  "actor_id" UUID NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_case_lifecycle_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shipment_case_lifecycle_history_case_fkey" FOREIGN KEY ("shipment_case_id") REFERENCES "shipment_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "shipment_case_lifecycle_history_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "shipment_case_lifecycle_history_case_time_idx" ON "shipment_case_lifecycle_history"("shipment_case_id", "occurred_at");

INSERT INTO "shipment_case_lifecycle_history" ("id", "shipment_case_id", "from_lifecycle", "to_lifecycle", "reason", "actor_id", "occurred_at")
SELECT 'legacy_' || md5(sc."id" || sc."closed_at"::text), sc."id", 'OPEN'::"ShipmentLifecycle", 'CLOSED'::"ShipmentLifecycle", sc."closure_reason", sc."closed_by_id", COALESCE(sc."closed_at", sc."updated_at")
FROM "shipment_cases" sc
WHERE sc."lifecycle" = 'CLOSED' AND sc."closed_by_id" IS NOT NULL;
