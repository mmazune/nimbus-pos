-- T13 phase 4 — printing without a driver. Additive only: a header setting, printed bills
-- (number and version), and a print queue per station.
ALTER TABLE "org_settings" ADD COLUMN "receipt_header" TEXT;

CREATE TABLE "bill_prints" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "bill_number" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "lines_hash" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "printed_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bill_prints_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "bill_prints_order_id_version_key" ON "bill_prints"("order_id", "version");
CREATE INDEX "bill_prints_branch_id_bill_number_idx" ON "bill_prints"("branch_id", "bill_number");

CREATE TYPE "PrintJobStatus" AS ENUM ('QUEUED', 'PRINTING', 'PRINTED', 'FAILED');

CREATE TABLE "print_jobs" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "station" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "document_id" TEXT NOT NULL,
    "order_id" TEXT,
    "status" "PrintJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "copy_of_job_id" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "claimed_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "printed_at" TIMESTAMP(3),
    CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "print_jobs_branch_id_station_status_idx" ON "print_jobs"("branch_id", "station", "status");
