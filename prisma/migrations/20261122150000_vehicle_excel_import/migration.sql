CREATE TYPE "VehicleImportBatchStatus" AS ENUM ('PREVIEWED', 'PROCESSING', 'COMPLETED');
CREATE TYPE "VehicleImportClassification" AS ENUM ('VALID', 'INVALID', 'DUPLICATE_IN_FILE', 'DUPLICATE_IN_DATABASE');
CREATE TYPE "VehicleImportOutcome" AS ENUM ('PENDING', 'PROCESSING', 'IMPORTED', 'REJECTED');

CREATE TABLE "vehicle_import_batches" (
  "id" TEXT NOT NULL,
  "filename" VARCHAR(255) NOT NULL,
  "uploaded_by_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmed_at" TIMESTAMPTZ(3),
  "processing_started_at" TIMESTAMPTZ(3),
  "total_rows" INTEGER NOT NULL,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "rejected_rows" INTEGER NOT NULL DEFAULT 0,
  "status" "VehicleImportBatchStatus" NOT NULL DEFAULT 'PREVIEWED',
  "preview_token_hash" CHAR(64),
  CONSTRAINT "vehicle_import_batches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_import_batches_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "vehicle_import_batches_preview_token_hash_key" ON "vehicle_import_batches"("preview_token_hash");
CREATE INDEX "vehicle_import_batches_created_at_idx" ON "vehicle_import_batches"("created_at");

CREATE TABLE "vehicle_import_rows" (
  "id" TEXT NOT NULL,
  "batch_id" TEXT NOT NULL,
  "excel_row_number" INTEGER NOT NULL,
  "vin" VARCHAR(17),
  "vehicle_data" JSONB,
  "classification" "VehicleImportClassification" NOT NULL,
  "outcome" "VehicleImportOutcome" NOT NULL DEFAULT 'PENDING',
  "errors" JSONB,
  "vehicle_id" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vehicle_import_rows_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_import_rows_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "vehicle_import_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_import_rows_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "vehicle_import_rows_batch_id_excel_row_number_key" ON "vehicle_import_rows"("batch_id", "excel_row_number");
CREATE INDEX "vehicle_import_rows_batch_id_classification_idx" ON "vehicle_import_rows"("batch_id", "classification");
