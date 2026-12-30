-- L1 part 3: the database refuses. The guards of books/data_model.prisma (G-1 to G-6, G-10, G-12,
-- G-13) as real constraints and triggers. Each message starts with its guard's name, so the API
-- can pass the database's own words on (apps/api/src/modules/books/refusal.ts). G-6 is in
-- migration 20261230120000 (months never overlap).

-- ── The journal grows (data model section 4) ──
CREATE TYPE "JournalKind" AS ENUM ('DAY_SALES', 'DAY_STOCK', 'EVENT', 'MONTH', 'ADJUSTING', 'OPENING', 'CLOSING');
-- G-13: who we owe or who owes us. Staff is not a party: no name of a person in the ledger.
CREATE TYPE "PartyType" AS ENUM ('SUPPLIER', 'CUSTOMER', 'DELIVERY_APP', 'OWNER', 'LENDER', 'AUTHORITY', 'RELATED_COMPANY');

ALTER TABLE "journal_entries" ADD COLUMN "legal_entity_id" TEXT,
  ADD COLUMN "year_id" TEXT,
  ADD COLUMN "kind" "JournalKind",
  ADD COLUMN "business_day" TEXT,
  ADD COLUMN "currency_code" TEXT NOT NULL DEFAULT 'UGX',
  ADD COLUMN "event_key" TEXT,
  ADD COLUMN "rule_key" TEXT,
  ADD COLUMN "by_hand" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "maker_id" TEXT,
  ADD COLUMN "approved_by_id" TEXT,
  ADD COLUMN "approved_at" TIMESTAMP(3),
  ADD COLUMN "asked_at" TIMESTAMP(3);
CREATE UNIQUE INDEX "journal_entries_event_key_key" ON "journal_entries"("event_key");
DROP INDEX "journal_entries_org_id_journal_number_key";
CREATE UNIQUE INDEX "journal_entries_legal_entity_id_journal_number_key" ON "journal_entries"("legal_entity_id", "journal_number");
CREATE UNIQUE INDEX "journal_entries_org_id_journal_number_old_key" ON "journal_entries"("org_id", "journal_number") WHERE "legal_entity_id" IS NULL;
CREATE INDEX "journal_entries_legal_entity_id_journal_date_idx" ON "journal_entries"("legal_entity_id", "journal_date");
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id")
  REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_year_id_fkey" FOREIGN KEY ("year_id")
  REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "journal_lines" ADD COLUMN "line_no" INTEGER,
  ADD COLUMN "currency_code" TEXT NOT NULL DEFAULT 'UGX',
  ADD COLUMN "branch_id" TEXT,
  ADD COLUMN "event_id" TEXT,
  ADD COLUMN "party_type" "PartyType",
  ADD COLUMN "party_id" TEXT,
  ADD COLUMN "subject_type" TEXT,
  ADD COLUMN "subject_id" TEXT,
  ADD COLUMN "tax_code_id" TEXT,
  ADD COLUMN "tax_base" DECIMAL(18,2);
CREATE UNIQUE INDEX "journal_lines_journal_entry_id_line_no_key" ON "journal_lines"("journal_entry_id", "line_no");
CREATE INDEX "journal_lines_account_id_branch_id_cost_center_id_idx" ON "journal_lines"("account_id", "branch_id", "cost_center_id");
CREATE INDEX "journal_lines_party_type_party_id_idx" ON "journal_lines"("party_type", "party_id");
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_tax_code_id_fkey" FOREIGN KEY ("tax_code_id")
  REFERENCES "tax_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Nothing cascades a delete into money (data model, PLAIN IDS): every link onto the journal restricts.
ALTER TABLE "journal_entries" DROP CONSTRAINT "journal_entries_org_id_fkey",
  ADD CONSTRAINT "journal_entries_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_entries" DROP CONSTRAINT "journal_entries_branch_id_fkey",
  ADD CONSTRAINT "journal_entries_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_entries" DROP CONSTRAINT "journal_entries_fiscal_period_id_fkey",
  ADD CONSTRAINT "journal_entries_fiscal_period_id_fkey" FOREIGN KEY ("fiscal_period_id") REFERENCES "fiscal_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_entries" DROP CONSTRAINT "journal_entries_posted_by_id_fkey",
  ADD CONSTRAINT "journal_entries_posted_by_id_fkey" FOREIGN KEY ("posted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_entries" DROP CONSTRAINT "journal_entries_reversed_from_id_fkey",
  ADD CONSTRAINT "journal_entries_reversed_from_id_fkey" FOREIGN KEY ("reversed_from_id") REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_lines" DROP CONSTRAINT "journal_lines_org_id_fkey",
  ADD CONSTRAINT "journal_lines_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_lines" DROP CONSTRAINT "journal_lines_journal_entry_id_fkey",
  ADD CONSTRAINT "journal_lines_journal_entry_id_fkey" FOREIGN KEY ("journal_entry_id") REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "journal_lines" DROP CONSTRAINT "journal_lines_cost_center_id_fkey",
  ADD CONSTRAINT "journal_lines_cost_center_id_fkey" FOREIGN KEY ("cost_center_id") REFERENCES "cost_centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ── The run of numbers, and the balances kept beside the lines ──
CREATE TABLE "journal_counters" (
    "legal_entity_id" TEXT NOT NULL,
    "year_id" TEXT NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "journal_counters_pkey" PRIMARY KEY ("legal_entity_id", "year_id")
);
ALTER TABLE "journal_counters" ADD CONSTRAINT "journal_counters_year_id_fkey" FOREIGN KEY ("year_id")
  REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "account_balances" (
    "id" TEXT NOT NULL,
    "legal_entity_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "branch_id" TEXT,
    "cost_center_id" TEXT,
    "debit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "lines" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "account_balances_pkey" PRIMARY KEY ("id"),
    -- G-5 here too: whole shillings, never below zero on either side.
    CONSTRAINT "account_balances_g5_sides" CHECK ("debit" >= 0 AND "credit" >= 0 AND "debit" = trunc("debit") AND "credit" = trunc("credit"))
);
-- G-12: a key with an empty branch or section is still one key.
CREATE UNIQUE INDEX "account_balances_legal_entity_id_account_id_day_branch_id_cost_center_id_key"
  ON "account_balances"("legal_entity_id", "account_id", "day", "branch_id", "cost_center_id") NULLS NOT DISTINCT;
CREATE INDEX "account_balances_legal_entity_id_day_idx" ON "account_balances"("legal_entity_id", "day");
CREATE INDEX "account_balances_account_id_day_idx" ON "account_balances"("account_id", "day");
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_account_id_fkey" FOREIGN KEY ("account_id")
  REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "journal_counters"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line('legal_entity_id', 'year_id');
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "journal_counters"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "account_balances"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "account_balances"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();

-- ── G-5: whole shillings, and every line above zero ──
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_g5_above_zero" CHECK ("amount" > 0) NOT VALID;
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_g5_whole_shillings"
  CHECK ("currency_code" <> 'UGX' OR "amount" = trunc("amount")) NOT VALID;
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_g5_whole_shillings"
  CHECK ("currency_code" <> 'UGX' OR ("total_debit" = trunc("total_debit") AND "total_credit" = trunc("total_credit"))) NOT VALID;

-- ── G-10: the one who wrote it never says yes to it ──
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_g10_two_people"
  CHECK ("approved_by_id" IS NULL OR "maker_id" IS NULL OR "approved_by_id" <> "maker_id");

-- ── G-1: a posted entry balances, checked when its transaction commits ──
CREATE OR REPLACE FUNCTION l1_g1_check(p_entry TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  e RECORD;
  n INTEGER;
  d NUMERIC;
  c NUMERIC;
BEGIN
  SELECT status, total_debit, total_credit, journal_number INTO e FROM journal_entries WHERE id = p_entry;
  IF NOT FOUND OR e.status = 'DRAFT' THEN
    RETURN;
  END IF;
  SELECT count(*), COALESCE(sum(amount) FILTER (WHERE direction = 'DEBIT'), 0),
         COALESCE(sum(amount) FILTER (WHERE direction = 'CREDIT'), 0)
    INTO n, d, c FROM journal_lines WHERE journal_entry_id = p_entry;
  IF n < 2 OR d <> c OR d <> e.total_debit OR c <> e.total_credit THEN
    RAISE EXCEPTION 'G-1: entry % does not balance: % lines, debits %, credits %, totals % and %',
      e.journal_number, n, d, c, e.total_debit, e.total_credit USING ERRCODE = 'check_violation';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION l1_g1_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM l1_g1_check(OLD.journal_entry_id);
  ELSE
    PERFORM l1_g1_check(NEW.journal_entry_id);
    IF TG_OP = 'UPDATE' AND OLD.journal_entry_id <> NEW.journal_entry_id THEN
      PERFORM l1_g1_check(OLD.journal_entry_id);
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_lines_g1_balanced AFTER INSERT OR UPDATE OR DELETE ON "journal_lines"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION l1_g1_lines();

CREATE OR REPLACE FUNCTION l1_g1_entries() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM l1_g1_check(NEW.id);
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_entries_g1_balanced AFTER INSERT OR UPDATE ON "journal_entries"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION l1_g1_entries();

-- ── G-2: append-only. A draft may change; from POSTED on nothing may, not even the status ──
CREATE OR REPLACE FUNCTION l1_g2_entries() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'G-2: the journal is append-only; it is never emptied' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'G-2: entry % is posted; it never changes and is never removed: turn it back with a second entry',
      OLD.journal_number USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_entries_g2_append_only BEFORE UPDATE OR DELETE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION l1_g2_entries();
CREATE TRIGGER journal_entries_g2_no_truncate BEFORE TRUNCATE ON "journal_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION l1_g2_entries();

CREATE OR REPLACE FUNCTION l1_g2_lines() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  s TEXT;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'G-2: the journal is append-only; it is never emptied' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    SELECT status INTO s FROM journal_entries WHERE id = OLD.journal_entry_id;
    IF s IS DISTINCT FROM 'DRAFT' AND s IS NOT NULL THEN
      RAISE EXCEPTION 'G-2: a line of a posted entry is never changed or removed' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT status INTO s FROM journal_entries WHERE id = NEW.journal_entry_id;
    IF s IS DISTINCT FROM 'DRAFT' AND s IS NOT NULL THEN
      RAISE EXCEPTION 'G-2: no line is added to a posted entry' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER journal_lines_g2_append_only BEFORE INSERT OR UPDATE OR DELETE ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION l1_g2_lines();
CREATE TRIGGER journal_lines_g2_no_truncate BEFORE TRUNCATE ON "journal_lines"
  FOR EACH STATEMENT EXECUTE FUNCTION l1_g2_lines();

-- ── G-4: a hand may not touch an account closed to hands; nothing touches a rested account ──
CREATE OR REPLACE FUNCTION l1_g4_line_ok(p_account TEXT, p_le TEXT, p_by_hand BOOLEAN) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
  a RECORD;
BEGIN
  SELECT code, legal_entity_id, allow_manual_posting, archived_at, merged_into_id INTO a FROM accounts WHERE id = p_account;
  IF a.archived_at IS NOT NULL OR a.merged_into_id IS NOT NULL THEN
    RAISE EXCEPTION 'G-4: account % is put away; nothing posts to it', a.code USING ERRCODE = 'check_violation';
  END IF;
  IF p_le IS NOT NULL AND a.legal_entity_id IS DISTINCT FROM p_le THEN
    RAISE EXCEPTION 'G-4: account % is not in the books of this company', a.code USING ERRCODE = 'check_violation';
  END IF;
  IF p_by_hand AND NOT a.allow_manual_posting THEN
    RAISE EXCEPTION 'G-4: account % is closed to hands; its own ledger writes it', a.code USING ERRCODE = 'check_violation';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION l1_g4_lines() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  e RECORD;
BEGIN
  SELECT legal_entity_id, by_hand INTO e FROM journal_entries WHERE id = NEW.journal_entry_id;
  PERFORM l1_g4_line_ok(NEW.account_id, e.legal_entity_id, COALESCE(e.by_hand, false));
  RETURN NEW;
END $$;
CREATE TRIGGER journal_lines_g4_accounts BEFORE INSERT OR UPDATE ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION l1_g4_lines();

-- ── G-3: the entry's date decides its month; nothing is written into a closed or locked month ──
-- Also checked here when an entry is posted: G-4 over all its lines (a draft may have changed
-- by_hand), and the first day of the books (only the opening entry is dated before it).
CREATE OR REPLACE FUNCTION l1_g3_entries() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_month TEXT;
  v_status TEXT;
  v_name TEXT;
  v_start DATE;
  l RECORD;
BEGIN
  IF NEW.status = 'DRAFT' THEN
    RETURN NEW;
  END IF;
  IF NEW.legal_entity_id IS NULL THEN
    RAISE EXCEPTION 'G-3: an entry is written in the books of a company' USING ERRCODE = 'check_violation';
  END IF;
  v_month := l1_month_for(NEW.legal_entity_id, NEW.journal_date);
  -- Held until this transaction ends, so a month cannot be locked under an entry being written.
  SELECT status, name INTO v_status, v_name FROM fiscal_periods WHERE id = v_month FOR SHARE;
  IF v_status IN ('CLOSED', 'LOCKED') THEN
    RAISE EXCEPTION 'G-3: % is locked; nothing dated % may be written in it', v_name, NEW.journal_date
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT books_start_on INTO v_start FROM legal_entities WHERE id = NEW.legal_entity_id;
  IF v_start IS NOT NULL AND NEW.journal_date < v_start AND NEW.kind IS DISTINCT FROM 'OPENING' THEN
    RAISE EXCEPTION 'G-3: the books of this company start on %; only the opening entry is dated before', v_start
      USING ERRCODE = 'check_violation';
  END IF;
  NEW.fiscal_period_id := v_month;
  IF TG_OP = 'UPDATE' THEN
    FOR l IN SELECT account_id FROM journal_lines WHERE journal_entry_id = NEW.id LOOP
      PERFORM l1_g4_line_ok(l.account_id, NEW.legal_entity_id, NEW.by_hand);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_entries_g3_open_month BEFORE INSERT OR UPDATE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION l1_g3_entries();

-- ── G-13: no name of a member of staff on a line or an entry ──
-- The party list has no staff word (PartyType above). And words that carry the full name of a
-- member of staff of the organisation (first and last name together, each of two letters or more)
-- are refused. The name is not repeated in the message.
CREATE OR REPLACE FUNCTION l1_g13_has_staff_name(p_org TEXT, p_words TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT p_words IS NOT NULL AND (
    EXISTS (SELECT 1 FROM employees e
             WHERE e.org_id = p_org AND length(btrim(e.first_name)) >= 2 AND length(btrim(e.last_name)) >= 2
               AND position(lower(btrim(e.first_name) || ' ' || btrim(e.last_name)) IN lower(p_words)) > 0)
    OR EXISTS (SELECT 1 FROM users u JOIN memberships m ON m.user_id = u.id
                WHERE m.organization_id = p_org AND length(btrim(u.first_name)) >= 2 AND length(btrim(u.last_name)) >= 2
                  AND position(lower(btrim(u.first_name) || ' ' || btrim(u.last_name)) IN lower(p_words)) > 0))
$$;

CREATE OR REPLACE FUNCTION l1_g13_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF l1_g13_has_staff_name(NEW.org_id, NEW.description) THEN
    RAISE EXCEPTION 'G-13: a line may not carry the name of a member of staff' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_lines_g13_no_staff BEFORE INSERT OR UPDATE ON "journal_lines"
  FOR EACH ROW EXECUTE FUNCTION l1_g13_lines();

CREATE OR REPLACE FUNCTION l1_g13_entries() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF l1_g13_has_staff_name(NEW.org_id, NEW.description) OR l1_g13_has_staff_name(NEW.org_id, NEW.reference) THEN
    RAISE EXCEPTION 'G-13: an entry may not carry the name of a member of staff' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_entries_g13_no_staff BEFORE INSERT OR UPDATE ON "journal_entries"
  FOR EACH ROW EXECUTE FUNCTION l1_g13_entries();
