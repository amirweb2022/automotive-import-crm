CREATE TABLE "record_deletions" (
  "id" TEXT NOT NULL,
  "entity_type" VARCHAR(80) NOT NULL,
  "entity_id" VARCHAR(80) NOT NULL,
  "actor_id" UUID NOT NULL,
  "snapshot" JSONB NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "record_deletions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "record_deletions_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "record_deletions_entity_time_idx" ON "record_deletions"("entity_type", "entity_id", "occurred_at");
CREATE INDEX "record_deletions_actor_time_idx" ON "record_deletions"("actor_id", "occurred_at");
