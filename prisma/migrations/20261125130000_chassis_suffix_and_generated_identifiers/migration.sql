DROP INDEX IF EXISTS "vehicles_vin_key";
CREATE INDEX IF NOT EXISTS "vehicles_vin_idx" ON "vehicles"("vin");
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_identifier_format"
  CHECK (char_length("vin") = 17 OR (char_length("vin") = 6 AND "vin" ~ '^[0-9]{6}$'));

CREATE TABLE "identifier_counters" (
  "scope" VARCHAR(32) NOT NULL,
  "value" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "identifier_counters_pkey" PRIMARY KEY ("scope"),
  CONSTRAINT "identifier_counters_value_nonnegative" CHECK ("value" >= 0)
);

INSERT INTO "identifier_counters" ("scope", "value")
SELECT 'carrier', COALESCE(MAX(substring("identifier" from 5)::BIGINT), 0)
FROM "carriers"
WHERE "identifier" ~ '^CAR-[0-9]{6,}$'
ON CONFLICT ("scope") DO NOTHING;

INSERT INTO "identifier_counters" ("scope", "value")
SELECT 'voyage-' || substring("identifier" from 5 for 4), MAX(substring("identifier" from 10)::BIGINT)
FROM "sea_voyages"
WHERE "identifier" ~ '^VOY-[0-9]{4}-[0-9]{6,}$'
GROUP BY substring("identifier" from 5 for 4)
ON CONFLICT ("scope") DO NOTHING;
