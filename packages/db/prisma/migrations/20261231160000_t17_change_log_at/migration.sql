-- T17 part 5 (T17-D24): the clock finds the late facts of closed days in change_log by time.
-- Rows of order_items and refund_lines carry no branch there, so (org_id, branch_id, at) does not serve.
CREATE INDEX "change_log_at_idx" ON "change_log" ("at");

-- T17 part 5 (OM-10): a kept day says how many of its sold lines had no known cost without
-- reading its lines again.
ALTER TABLE "day_totals" ADD COLUMN "no_cost" INTEGER NOT NULL DEFAULT 0;
