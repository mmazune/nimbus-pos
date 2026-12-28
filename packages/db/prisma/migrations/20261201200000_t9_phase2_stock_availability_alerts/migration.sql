-- T9 phase 2: sold out from stock, We have it, count tasks, the alert engine. Additive only.
ALTER TYPE "MenuAvailabilitySource" ADD VALUE IF NOT EXISTS 'STOCK';

CREATE TYPE "StockAvailabilityMode" AS ENUM ('OFF', 'WARN', 'BLOCK');
CREATE TYPE "StaffAlertKind" AS ENUM ('ITEM_LOW', 'ITEM_SOLD_OUT', 'LINE_UNSENDABLE', 'STORE_LOW',
  'REQUEST_WAITING', 'REQUEST_SHORT', 'TO_BUY', 'STOCK_MISSING', 'STOCK_NEGATIVE',
  'WASTE_OVER_LIMIT', 'COUNT_VARIANCE', 'COST_CHANGED', 'NO_COST', 'TICKET_LATE', 'READY_WAITING',
  'APPROVAL_WAITING', 'BOOKING_LATE', 'BOOKING_TABLE_BUSY', 'BILL_CHANGED', 'PAYMENT_PENDING',
  'TILL_DIFFERENCE', 'DAY_NOT_CLOSED', 'DEVICE_DOWN');
CREATE TYPE "StaffAlertState" AS ENUM ('OPEN', 'CLEARED');
CREATE TYPE "CountTaskReason" AS ENUM ('WE_HAVE_IT', 'MISSING', 'NEGATIVE', 'CALENDAR');
CREATE TYPE "CountTaskStatus" AS ENUM ('OPEN', 'DONE');

ALTER TABLE "org_settings"
  ADD COLUMN "stock_availability_mode" "StockAvailabilityMode" NOT NULL DEFAULT 'WARN';
ALTER TABLE "menu_items"
  ADD COLUMN "stock_availability_mode" "StockAvailabilityMode",
  ADD COLUMN "low_servings" INTEGER;

CREATE TABLE "stock_availability_overrides" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "business_day" TEXT NOT NULL,
    "by_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cleared_at" TIMESTAMP(3),
    CONSTRAINT "stock_availability_overrides_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "stock_availability_overrides_menu_item_id_business_day_key"
    ON "stock_availability_overrides"("menu_item_id", "business_day");
CREATE INDEX "stock_availability_overrides_branch_id_business_day_idx"
    ON "stock_availability_overrides"("branch_id", "business_day");

CREATE TABLE "count_tasks" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "reason" "CountTaskReason" NOT NULL,
    "status" "CountTaskStatus" NOT NULL DEFAULT 'OPEN',
    "opened_by_id" TEXT,
    "menu_item_id" TEXT,
    "count_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "done_at" TIMESTAMP(3),
    CONSTRAINT "count_tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "count_tasks_branch_id_status_idx" ON "count_tasks"("branch_id", "status");

CREATE TABLE "staff_alerts" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "kind" "StaffAlertKind" NOT NULL,
    "subject_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "state" "StaffAlertState" NOT NULL DEFAULT 'OPEN',
    "summary" TEXT NOT NULL,
    "payload" JSONB,
    "raised_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "climbs_at" TIMESTAMP(3),
    "climbed_at" TIMESTAMP(3),
    "cleared_at" TIMESTAMP(3),
    "cleared_by" TEXT,
    CONSTRAINT "staff_alerts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "staff_alerts_branch_id_state_idx" ON "staff_alerts"("branch_id", "state");
-- Once per crossing: at most one open alert of a kind for one subject.
CREATE UNIQUE INDEX "staff_alerts_one_open"
    ON "staff_alerts"("branch_id", "kind", "subject_type", "subject_id") WHERE "state" = 'OPEN';

CREATE TABLE "staff_alert_reads" (
    "id" TEXT NOT NULL,
    "alert_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "staff_alert_reads_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_alert_reads_alert_id_fkey" FOREIGN KEY ("alert_id")
        REFERENCES "staff_alerts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "staff_alert_reads_alert_id_user_id_key"
    ON "staff_alert_reads"("alert_id", "user_id");
