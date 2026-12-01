-- T13 phase 2 — no number clashes anywhere. One counter table for every numbered kind, and a
-- number on the things that had none (requests, store requests, purchase orders, deliveries,
-- counts). Additive only: new table, new nullable columns, new unique indexes (NULLs never clash).
CREATE TABLE "number_counters" (
    "scope_key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "last" BIGINT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "number_counters_pkey" PRIMARY KEY ("scope_key", "kind")
);

ALTER TABLE "approval_requests" ADD COLUMN "number" TEXT;
ALTER TABLE "store_requests" ADD COLUMN "number" TEXT;
ALTER TABLE "purchase_orders" ADD COLUMN "number" TEXT;
ALTER TABLE "deliveries" ADD COLUMN "number" TEXT;
ALTER TABLE "stock_counts" ADD COLUMN "number" TEXT;

CREATE UNIQUE INDEX "approval_requests_branch_id_number_key" ON "approval_requests"("branch_id", "number");
CREATE UNIQUE INDEX "store_requests_branch_id_number_key" ON "store_requests"("branch_id", "number");
CREATE UNIQUE INDEX "purchase_orders_branch_id_number_key" ON "purchase_orders"("branch_id", "number");
CREATE UNIQUE INDEX "deliveries_branch_id_number_key" ON "deliveries"("branch_id", "number");
CREATE UNIQUE INDEX "stock_counts_branch_id_number_key" ON "stock_counts"("branch_id", "number");
