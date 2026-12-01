ALTER TABLE "vehicle_costs"
ADD COLUMN "creation_idempotency_key" VARCHAR(100),
ADD COLUMN "creation_payload_hash" CHAR(64);

CREATE UNIQUE INDEX "vehicle_costs_creation_idempotency_key_key"
ON "vehicle_costs"("creation_idempotency_key");
