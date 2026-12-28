-- T16A parts 1, 2, 3 and 5: the company behind a branch, tax kept on every line, a discount that
-- keeps what it was asked on, and the trading day on the bill, its payments and cash movements.
-- Tables and columns are named as in docs/direction/v3/books/data_model.prisma.

CREATE TYPE "LegalForm" AS ENUM ('COMPANY', 'SOLE_TRADER', 'PARTNERSHIP', 'NGO');
CREATE TYPE "TaxKind" AS ENUM ('VAT', 'PAYE', 'NSSF', 'LST', 'WITHHOLDING', 'INCOME_TAX');
CREATE TYPE "TaxUse" AS ENUM ('SALE', 'PURCHASE', 'WITHHOLDING', 'NONE');
CREATE TYPE "TaxTreatment" AS ENUM ('STANDARD', 'ZERO', 'EXEMPT', 'OUTSIDE', 'REVERSE_CHARGE');
CREATE TYPE "TaxRecovery" AS ENUM ('NOT_ASKED', 'CLAIM', 'WAIT', 'COST');
CREATE TYPE "OrderTaxState" AS ENUM ('KEPT', 'BEFORE_TAX_KEPT', 'NOT_REGISTERED');
CREATE TYPE "LineFate" AS ENUM ('SOLD', 'ON_THE_HOUSE', 'FOR_THE_OWNER', 'STAFF_FOOD', 'THROWN_AWAY', 'MADE_AGAIN');
CREATE TYPE "CostState" AS ENUM ('KNOWN', 'AT_LEAST', 'NOT_KNOWN', 'TYPED');

CREATE TABLE "legal_entities" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL,
    "trading_name" TEXT,
    "form" "LegalForm" NOT NULL DEFAULT 'COMPANY',
    "tin" TEXT,
    "address" TEXT,
    "home_currency" TEXT NOT NULL DEFAULT 'UGX',
    "year_starts_month" INTEGER NOT NULL DEFAULT 7,
    "books_here" BOOLEAN NOT NULL DEFAULT true,
    "books_start_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "legal_entities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "legal_entities_org_id_idx" ON "legal_entities"("org_id");

CREATE TABLE "tax_registrations" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "legal_entity_id" TEXT NOT NULL,
    "kind" "TaxKind" NOT NULL,
    "number" TEXT,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "maker_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tax_registrations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tax_registrations_legal_entity_id_kind_starts_on_key" ON "tax_registrations"("legal_entity_id", "kind", "starts_on");

CREATE TABLE "tax_codes" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "legal_entity_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "use" "TaxUse" NOT NULL,
    "treatment" "TaxTreatment" NOT NULL,
    "recovery" "TaxRecovery" NOT NULL DEFAULT 'NOT_ASKED',
    "posts" BOOLEAN NOT NULL DEFAULT true,
    "account_id" TEXT,
    "return_box" TEXT,
    "active_from" DATE,
    "archived_at" TIMESTAMP(3),
    CONSTRAINT "tax_codes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tax_codes_legal_entity_id_code_key" ON "tax_codes"("legal_entity_id", "code");

CREATE TABLE "tax_rates" (
    "id" TEXT NOT NULL,
    "tax_code_id" TEXT NOT NULL,
    "percent" DECIMAL(7,4) NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "source" TEXT,
    "maker_id" TEXT,
    CONSTRAINT "tax_rates_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tax_rates_tax_code_id_starts_on_key" ON "tax_rates"("tax_code_id", "starts_on");

CREATE TABLE "discount_lines" (
    "id" TEXT NOT NULL,
    "discount_id" TEXT NOT NULL,
    "order_item_id" TEXT NOT NULL,
    "value" DECIMAL(18,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "discount_lines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "discount_lines_order_item_id_idx" ON "discount_lines"("order_item_id");
CREATE UNIQUE INDEX "discount_lines_discount_id_order_item_id_key" ON "discount_lines"("discount_id", "order_item_id");

ALTER TABLE "branches" ADD COLUMN "legal_entity_id" TEXT;
-- Part 4: a new branch is in Kampala and trades in shillings. An existing branch keeps its own.
ALTER TABLE "branches" ALTER COLUMN "timezone" SET DEFAULT 'Africa/Kampala';
ALTER TABLE "branches" ALTER COLUMN "currency_code" SET DEFAULT 'UGX';
ALTER TABLE "cash_movements" ADD COLUMN "trading_day" TEXT;
ALTER TABLE "payments" ADD COLUMN "trading_day" TEXT;
ALTER TABLE "discounts" ADD COLUMN "base_amount" DECIMAL(18,2);
ALTER TABLE "tax_categories" ADD COLUMN "tax_code_id" TEXT;
ALTER TABLE "orders"
  ADD COLUMN "tax_state" "OrderTaxState" NOT NULL DEFAULT 'KEPT',
  ADD COLUMN "trading_day" TEXT;
ALTER TABLE "order_items"
  ADD COLUMN "fate" "LineFate" NOT NULL DEFAULT 'SOLD',
  ADD COLUMN "discount_share" DECIMAL(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN "service_share" DECIMAL(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN "payable" DECIMAL(18,2),
  ADD COLUMN "tax_code_id" TEXT,
  ADD COLUMN "tax_rate_pct" DECIMAL(7,4),
  ADD COLUMN "tax_treatment" "TaxTreatment",
  ADD COLUMN "tax_amount" DECIMAL(18,2),
  ADD COLUMN "tax_owed" BOOLEAN,
  ADD COLUMN "net_amount" DECIMAL(18,2),
  ADD COLUMN "tax_frozen_at" TIMESTAMP(3);

ALTER TABLE "tax_registrations" ADD CONSTRAINT "tax_registrations_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id") REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tax_codes" ADD CONSTRAINT "tax_codes_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id") REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tax_rates" ADD CONSTRAINT "tax_rates_tax_code_id_fkey" FOREIGN KEY ("tax_code_id") REFERENCES "tax_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tax_categories" ADD CONSTRAINT "tax_categories_tax_code_id_fkey" FOREIGN KEY ("tax_code_id") REFERENCES "tax_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "discount_lines" ADD CONSTRAINT "discount_lines_discount_id_fkey" FOREIGN KEY ("discount_id") REFERENCES "discounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "branches" ADD CONSTRAINT "branches_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id") REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A rate is closed by a later row, never edited (R15): no update, no delete.
CREATE FUNCTION "tax_rates_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'tax_rates is append-only: a new rate is a new row with its first day';
END $$;
CREATE TRIGGER "tax_rates_no_update_or_delete" BEFORE UPDATE OR DELETE ON "tax_rates"
  FOR EACH ROW EXECUTE FUNCTION "tax_rates_append_only"();

-- ── Every existing organisation gets its company, from what it has ──
-- The legal name (or the name), the TIN, the currency of its settings. Its first trading day is
-- the business day it was made on (Kampala time, the venue's cut-off hour).
CREATE TEMP TABLE t16a_org_day AS
SELECT o.id AS org_id,
       to_char(o.created_at + interval '3 hours'
               - make_interval(hours => COALESCE(s.business_day_ends_hour, 5)), 'YYYY-MM-DD')::date AS first_day,
       COALESCE(s.vat_percent, 18.00) AS vat_percent
FROM "organizations" o
LEFT JOIN "org_settings" s ON s.org_id = o.id;

INSERT INTO "legal_entities" ("id", "org_id", "legal_name", "trading_name", "tin", "home_currency", "updated_at")
SELECT 'le' || substr(md5(o.id), 1, 23), o.id, COALESCE(o.legal_name, o.name), o.name, o.tax_id,
       COALESCE((SELECT s.currency FROM "org_settings" s WHERE s.org_id = o.id), 'UGX'), CURRENT_TIMESTAMP
FROM "organizations" o;

UPDATE "branches" b SET "legal_entity_id" = 'le' || substr(md5(b.organization_id), 1, 23);

-- Registered for VAT from its first trading day when its settings carry a VAT percent; the owner
-- corrects the date. The maker is the migration itself.
INSERT INTO "tax_registrations" ("id", "org_id", "legal_entity_id", "kind", "number", "starts_on", "maker_id")
SELECT 'tr' || substr(md5(d.org_id || 'VAT'), 1, 23), d.org_id, 'le' || substr(md5(d.org_id), 1, 23),
       'VAT', o.tax_id, d.first_day, 'migration:t16a'
FROM t16a_org_day d JOIN "organizations" o ON o.id = d.org_id
WHERE d.vat_percent > 0;

-- The three sale groups of every company: standard (the settings' percent), zero and exempt.
INSERT INTO "tax_codes" ("id", "org_id", "legal_entity_id", "code", "name", "use", "treatment", "active_from")
SELECT 'tc' || substr(md5(d.org_id || c.code), 1, 23), d.org_id, 'le' || substr(md5(d.org_id), 1, 23),
       c.code, c.name, 'SALE', c.treatment::"TaxTreatment", d.first_day
FROM t16a_org_day d
CROSS JOIN (VALUES ('OUT-STD', 'VAT standard', 'STANDARD'),
                   ('OUT-ZERO', 'VAT zero-rated', 'ZERO'),
                   ('OUT-EXEMPT', 'VAT exempt', 'EXEMPT')) AS c(code, name, treatment);

INSERT INTO "tax_rates" ("id", "tax_code_id", "percent", "starts_on", "source", "maker_id")
SELECT 'rt' || substr(md5(tc.id), 1, 23), tc.id,
       CASE WHEN tc.treatment = 'STANDARD' THEN d.vat_percent ELSE 0 END,
       d.first_day, 'org_settings.vat_percent at T16A', 'migration:t16a'
FROM "tax_codes" tc JOIN t16a_org_day d ON d.org_id = tc.org_id;

-- A tax group points at its company's code: a group at 0 % named "exempt" is exempt, any other
-- group at 0 % is zero-rated, every other group is standard.
UPDATE "tax_categories" c
SET "tax_code_id" = 'tc' || substr(md5(c.org_id ||
      CASE WHEN c.rate = 0 AND c.name ILIKE '%exempt%' THEN 'OUT-EXEMPT'
           WHEN c.rate = 0 THEN 'OUT-ZERO'
           ELSE 'OUT-STD' END), 1, 23);

-- ── Bills already closed stay as they are, marked "before tax was kept" ──
UPDATE "orders" SET "tax_state" = 'BEFORE_TAX_KEPT' WHERE "status" IN ('CLOSED', 'VOIDED');

-- ── From now on the database writes it, whatever code path makes the row ──
-- A bill: the trading day it opened on (a bill split or moved off another keeps that one's day).
-- A payment: its bill's day. A cash movement: the day its till session opened on. One rule, the
-- same as businessDayOf() in the API: Kampala time (UTC+3) less the venue's cut-off hour.
CREATE FUNCTION "t16a_day_of"(at TIMESTAMP, org TEXT) RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT to_char(at + interval '3 hours' - make_interval(hours => COALESCE(
    (SELECT s.business_day_ends_hour FROM "org_settings" s WHERE s.org_id = org), 5)), 'YYYY-MM-DD')
$$;

CREATE FUNCTION "t16a_order_day"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.trading_day IS NULL AND NEW.split_from_order_id IS NOT NULL THEN
    SELECT o.trading_day INTO NEW.trading_day FROM "orders" o WHERE o.id = NEW.split_from_order_id;
  END IF;
  IF NEW.trading_day IS NULL THEN
    NEW.trading_day := "t16a_day_of"(COALESCE(NEW.created_at, CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), NEW.org_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "orders_trading_day" BEFORE INSERT ON "orders"
  FOR EACH ROW EXECUTE FUNCTION "t16a_order_day"();

CREATE FUNCTION "t16a_payment_day"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.trading_day IS NULL AND NEW.order_id IS NOT NULL THEN
    SELECT o.trading_day INTO NEW.trading_day FROM "orders" o WHERE o.id = NEW.order_id;
  END IF;
  IF NEW.trading_day IS NULL THEN
    NEW.trading_day := "t16a_day_of"(COALESCE(NEW.created_at, CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), NEW.org_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "payments_trading_day" BEFORE INSERT ON "payments"
  FOR EACH ROW EXECUTE FUNCTION "t16a_payment_day"();

CREATE FUNCTION "t16a_cash_day"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.trading_day IS NULL THEN
    SELECT "t16a_day_of"(t.opened_at, NEW.org_id) INTO NEW.trading_day
      FROM "till_sessions" t WHERE t.id = NEW.till_session_id;
  END IF;
  IF NEW.trading_day IS NULL THEN
    NEW.trading_day := "t16a_day_of"(COALESCE(NEW.created_at, CURRENT_TIMESTAMP AT TIME ZONE 'UTC'), NEW.org_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "cash_movements_trading_day" BEFORE INSERT ON "cash_movements"
  FOR EACH ROW EXECUTE FUNCTION "t16a_cash_day"();

-- ── The trading day on every bill, payment and cash movement that exists, by the same rule ──
UPDATE "orders" SET "trading_day" = "t16a_day_of"("created_at", "org_id") WHERE "split_from_order_id" IS NULL;
UPDATE "orders" c SET "trading_day" = COALESCE(p.trading_day, "t16a_day_of"(c.created_at, c.org_id))
  FROM "orders" p WHERE p.id = c.split_from_order_id;
UPDATE "orders" SET "trading_day" = "t16a_day_of"("created_at", "org_id") WHERE "trading_day" IS NULL;
UPDATE "payments" p SET "trading_day" = COALESCE(o.trading_day, "t16a_day_of"(p.created_at, p.org_id))
  FROM "orders" o WHERE o.id = p.order_id;
UPDATE "payments" SET "trading_day" = "t16a_day_of"("created_at", "org_id") WHERE "trading_day" IS NULL;
UPDATE "cash_movements" m SET "trading_day" = "t16a_day_of"(t.opened_at, m.org_id)
  FROM "till_sessions" t WHERE t.id = m.till_session_id;

CREATE INDEX "orders_branch_id_trading_day_idx" ON "orders"("branch_id", "trading_day");
CREATE INDEX "payments_branch_id_trading_day_idx" ON "payments"("branch_id", "trading_day");

DROP TABLE t16a_org_day;
