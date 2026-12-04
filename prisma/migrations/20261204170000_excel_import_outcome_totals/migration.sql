ALTER TABLE "vehicle_import_batches"
  ADD COLUMN "skipped_rows" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "failed_rows" INTEGER NOT NULL DEFAULT 0;

UPDATE "vehicle_import_batches" AS batch
SET
  "skipped_rows" = outcomes.skipped_rows,
  "failed_rows" = outcomes.failed_rows
FROM (
  SELECT
    "batch_id",
    COUNT(*) FILTER (
      WHERE "outcome" = 'REJECTED'
        AND "classification" IN ('DUPLICATE_IN_FILE', 'DUPLICATE_IN_DATABASE')
    )::INTEGER AS skipped_rows,
    COUNT(*) FILTER (
      WHERE "outcome" = 'REJECTED'
        AND "classification" NOT IN ('DUPLICATE_IN_FILE', 'DUPLICATE_IN_DATABASE')
    )::INTEGER AS failed_rows
  FROM "vehicle_import_rows"
  GROUP BY "batch_id"
) AS outcomes
WHERE batch."id" = outcomes."batch_id";
