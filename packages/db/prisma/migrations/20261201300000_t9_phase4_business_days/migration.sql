-- T9 phase 4: a closed business day and its day report. Additive only.
CREATE TABLE "business_days" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CLOSED',
    "closed_by_id" TEXT NOT NULL,
    "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "report" JSONB NOT NULL,
    "reset_batch" TEXT,
    CONSTRAINT "business_days_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "business_days_branch_id_day_key" ON "business_days"("branch_id", "day");
