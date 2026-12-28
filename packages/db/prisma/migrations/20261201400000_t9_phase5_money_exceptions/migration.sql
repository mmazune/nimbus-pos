-- T9 phase 5: money exceptions (07-scenarios-and-rules.md, "Money"). Additive only.
ALTER TABLE "org_settings"
  ADD COLUMN "open_item_cap" DECIMAL(12,2) NOT NULL DEFAULT 20000,
  ADD COLUMN "service_charge_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN "tips_at_payment" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN "service_charge" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE "happy_hours" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "days" INTEGER[],
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "happy_hours_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "happy_hours_branch_id_menu_item_id_idx" ON "happy_hours"("branch_id", "menu_item_id");

CREATE TABLE "tips" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "by_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tips_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "tips_branch_id_created_at_idx" ON "tips"("branch_id", "created_at");
