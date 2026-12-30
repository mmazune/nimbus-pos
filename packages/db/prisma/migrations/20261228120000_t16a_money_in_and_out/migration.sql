-- T16A parts 4, 6, 7 and 8: guests, the two sections and the cost state of a line, times written
-- once and by whom; mobile money seen or not seen and the same four digits once a day; pays later,
-- the app pays us, takeaway numbers, deposits given back, the agreed spend; a bill opened again and
-- a dish given back once, with the lines of its refund.

CREATE TYPE "SectionKind" AS ENUM ('KITCHEN', 'BAR', 'FLOOR', 'EVENTS', 'STORE', 'OFFICE', 'SHARED', 'OTHER');

CREATE TYPE "MoneySeen" AS ENUM ('SEEN', 'NOT_SEEN');

CREATE TYPE "DigitKind" AS ENUM ('MOBILE', 'CARD');

CREATE TYPE "DigitUse" AS ENUM ('BILL', 'OLD_BILL', 'DEPOSIT', 'TAB');

ALTER TYPE "PaymentMethod" ADD VALUE 'ON_ACCOUNT';
ALTER TYPE "PaymentMethod" ADD VALUE 'APP';

ALTER TABLE "cost_centers" ADD COLUMN     "kind" "SectionKind" NOT NULL DEFAULT 'OTHER';

ALTER TABLE "order_items" ADD COLUMN     "collected_at" TIMESTAMP(3),
ADD COLUMN     "collected_by_id" TEXT,
ADD COLUMN     "cost_state" "CostState" NOT NULL DEFAULT 'NOT_KNOWN',
ADD COLUMN     "made_section_id" TEXT,
ADD COLUMN     "ready_at" TIMESTAMP(3),
ADD COLUMN     "ready_by_id" TEXT,
ADD COLUMN     "returned_qty" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sent_by_id" TEXT,
ADD COLUMN     "sold_section_id" TEXT;

ALTER TABLE "orders" ADD COLUMN     "agreed_let_go_by_id" TEXT,
ADD COLUMN     "agreed_let_go_reason" TEXT,
ADD COLUMN     "agreed_spend" DECIMAL(18,2),
ADD COLUMN     "guest_count" INTEGER,
ADD COLUMN     "handed_over_at" TIMESTAMP(3),
ADD COLUMN     "handed_over_by_id" TEXT,
ADD COLUMN     "paid_at" TIMESTAMP(3),
ADD COLUMN     "paid_by_id" TEXT,
ADD COLUMN     "ready_by" TIMESTAMP(3),
ADD COLUMN     "reopen_reason" TEXT,
ADD COLUMN     "reopened_at" TIMESTAMP(3),
ADD COLUMN     "reopened_by_id" TEXT,
ADD COLUMN     "takeaway_name" TEXT,
ADD COLUMN     "takeaway_no" INTEGER;

ALTER TABLE "org_settings" ADD COLUMN     "not_seen_limit" DECIMAL(18,2) NOT NULL DEFAULT 20000;

ALTER TABLE "payments" ADD COLUMN     "allowed_by_id" TEXT,
ADD COLUMN     "app_name" TEXT,
ADD COLUMN     "customer_account_id" TEXT,
ADD COLUMN     "momo_last4" VARCHAR(4),
ADD COLUMN     "second_person_id" TEXT,
ADD COLUMN     "seen" "MoneySeen",
ADD COLUMN     "seen_at" TIMESTAMP(3),
ADD COLUMN     "seen_by_id" TEXT,
ADD COLUMN     "slow_window_id" TEXT,
ADD COLUMN     "supervisor_id" TEXT;

ALTER TABLE "reservation_deposits" ADD COLUMN     "returned_at" TIMESTAMP(3),
ADD COLUMN     "returned_by_id" TEXT,
ADD COLUMN     "returned_method" TEXT,
ADD COLUMN     "returned_reference" TEXT;

ALTER TABLE "reservations" ADD COLUMN     "agreed_spend" DECIMAL(18,2);

CREATE TABLE "digit_claims" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "trading_day" TEXT NOT NULL,
    "kind" "DigitKind" NOT NULL,
    "last4" VARCHAR(4) NOT NULL,
    "claim_no" INTEGER NOT NULL,
    "use" "DigitUse" NOT NULL,
    "subject_id" TEXT NOT NULL,
    "subject_label" TEXT NOT NULL,
    "payment_id" TEXT,
    "amount" DECIMAL(18,2) NOT NULL,
    "network" TEXT,
    "claimed_by_id" TEXT NOT NULL,
    "let_through_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "digit_claims_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "slow_message_windows" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "opened_by_id" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,

CONSTRAINT "slow_message_windows_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "refund_lines" (
    "id" TEXT NOT NULL,
    "refund_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "tax" DECIMAL(18,2) NOT NULL,
    "tax_rate_pct" DECIMAL(7,4),
    "tax_treatment" "TaxTreatment",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

CONSTRAINT "refund_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "digit_claims_branch_id_trading_day_idx" ON "digit_claims"("branch_id", "trading_day");

CREATE UNIQUE INDEX "digit_claims_branch_id_trading_day_kind_last4_claim_no_key" ON "digit_claims"("branch_id", "trading_day", "kind", "last4", "claim_no");

CREATE INDEX "slow_message_windows_branch_id_opened_at_idx" ON "slow_message_windows"("branch_id", "opened_at");

CREATE INDEX "refund_lines_refund_id_idx" ON "refund_lines"("refund_id");

CREATE INDEX "refund_lines_order_item_id_idx" ON "refund_lines"("order_item_id");

ALTER TABLE "refund_lines" ADD CONSTRAINT "refund_lines_refund_id_fkey" FOREIGN KEY ("refund_id") REFERENCES "refunds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ── Rules Prisma cannot say ──

-- S-3: four digits, never a whole number.
ALTER TABLE "digit_claims" ADD CONSTRAINT "digit_claims_last4_four_digits" CHECK ("last4" ~ '^[0-9]{4}$');
ALTER TABLE "payments" ADD CONSTRAINT "payments_momo_last4_four_digits" CHECK ("momo_last4" IS NULL OR "momo_last4" ~ '^[0-9]{4}$');
ALTER TABLE "digit_claims" ADD CONSTRAINT "digit_claims_claim_no_positive" CHECK ("claim_no" >= 1);

-- S-11: a dish goes back once: never more of a line than it had.
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_returned_qty_fits" CHECK ("returned_qty" >= 0 AND "returned_qty" <= "quantity");

-- Part 7: a takeaway's number is its own on the day.
CREATE UNIQUE INDEX "orders_takeaway_no_of_the_day" ON "orders"("branch_id", "trading_day", "takeaway_no") WHERE "takeaway_no" IS NOT NULL;

-- Part 4: sent, ready, collected and paid are written once. A second write of another time is refused.
CREATE FUNCTION "t16a_times_written_once"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'order_items' THEN
    IF OLD.sent_at IS NOT NULL AND NEW.sent_at IS DISTINCT FROM OLD.sent_at THEN
      RAISE EXCEPTION 'order_items.sent_at is written once';
    END IF;
    IF OLD.ready_at IS NOT NULL AND NEW.ready_at IS DISTINCT FROM OLD.ready_at THEN
      RAISE EXCEPTION 'order_items.ready_at is written once';
    END IF;
    IF OLD.collected_at IS NOT NULL AND NEW.collected_at IS DISTINCT FROM OLD.collected_at THEN
      RAISE EXCEPTION 'order_items.collected_at is written once';
    END IF;
  ELSE
    IF OLD.paid_at IS NOT NULL AND NEW.paid_at IS DISTINCT FROM OLD.paid_at THEN
      RAISE EXCEPTION 'orders.paid_at is written once';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "order_items_times_once" BEFORE UPDATE ON "order_items"
  FOR EACH ROW EXECUTE FUNCTION "t16a_times_written_once"();
CREATE TRIGGER "orders_paid_once" BEFORE UPDATE ON "orders"
  FOR EACH ROW EXECUTE FUNCTION "t16a_times_written_once"();

-- Part 4: every bill already paid gets its paid time from its last payment (no person: not known).
UPDATE "orders" o SET "paid_at" = p.at
  FROM (SELECT "order_id", max("created_at") AS at FROM "payments" WHERE "status" IN ('COMPLETED', 'REFUNDED') GROUP BY "order_id") p
  WHERE p.order_id = o.id AND o.status = 'CLOSED' AND o.paid_at IS NULL;
