-- L1 part 6: the first day. Opening balances typed or read from a CSV file, checked (both
-- sides; each list against its account), and accepted by a second person, which posts one
-- opening entry (P-82) on the day before the books' first day.
CREATE TYPE "MoveInSource" AS ENUM ('TYPED', 'FILE', 'API');
CREATE TYPE "MoveInState" AS ENUM ('DRAFT', 'ACCEPTED', 'DROPPED');
CREATE TYPE "MoveInRowKind" AS ENUM ('BALANCE', 'OPEN_SUPPLIER_INVOICE', 'OPEN_CUSTOMER_INVOICE');

CREATE TABLE "move_ins" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "legal_entity_id" TEXT NOT NULL,
    "source" "MoveInSource" NOT NULL,
    "as_at" DATE NOT NULL,
    "state" "MoveInState" NOT NULL DEFAULT 'DRAFT',
    "maker_id" TEXT NOT NULL,
    "accepted_by_id" TEXT,
    "accepted_at" TIMESTAMP(3),
    "dropped_why" TEXT,
    "journal_entry_id" TEXT,
    "file_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "move_ins_pkey" PRIMARY KEY ("id"),
    -- G-10: the one who wrote the first day never accepts it.
    CONSTRAINT "move_ins_g10_two_people" CHECK ("accepted_by_id" IS NULL OR "accepted_by_id" <> "maker_id"),
    CONSTRAINT "move_ins_accepted_whole" CHECK ("state" <> 'ACCEPTED' OR ("accepted_by_id" IS NOT NULL AND "journal_entry_id" IS NOT NULL)),
    CONSTRAINT "move_ins_dropped_why" CHECK ("state" <> 'DROPPED' OR length(btrim(coalesce("dropped_why", ''))) > 0)
);
CREATE UNIQUE INDEX "move_ins_journal_entry_id_key" ON "move_ins"("journal_entry_id");
CREATE INDEX "move_ins_legal_entity_id_state_idx" ON "move_ins"("legal_entity_id", "state");
-- One accepted first day per company.
CREATE UNIQUE INDEX "move_ins_one_accepted_per_company" ON "move_ins"("legal_entity_id") WHERE "state" = 'ACCEPTED';
ALTER TABLE "move_ins" ADD CONSTRAINT "move_ins_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id")
  REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "move_ins" ADD CONSTRAINT "move_ins_journal_entry_id_fkey" FOREIGN KEY ("journal_entry_id")
  REFERENCES "journal_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "move_in_rows" (
    "id" TEXT NOT NULL,
    "move_in_id" TEXT NOT NULL,
    "line_no" INTEGER NOT NULL,
    "kind" "MoveInRowKind" NOT NULL,
    "raw" JSONB,
    "account_id" TEXT,
    "side" "JournalLineDirection",
    "amount" DECIMAL(18,2),
    "party" TEXT,
    "reference" TEXT,
    "problem" TEXT,
    CONSTRAINT "move_in_rows_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "move_in_rows_move_in_id_line_no_key" ON "move_in_rows"("move_in_id", "line_no");
ALTER TABLE "move_in_rows" ADD CONSTRAINT "move_in_rows_move_in_id_fkey" FOREIGN KEY ("move_in_id")
  REFERENCES "move_ins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "move_in_rows" ADD CONSTRAINT "move_in_rows_account_id_fkey" FOREIGN KEY ("account_id")
  REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Once accepted or dropped, a first day and its rows never change.
CREATE OR REPLACE FUNCTION l1_move_in_frozen() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  s TEXT;
BEGIN
  IF TG_TABLE_NAME = 'move_ins' THEN
    s := OLD.state::text;
  ELSE
    SELECT state::text INTO s FROM move_ins WHERE id = OLD.move_in_id;
  END IF;
  IF s <> 'DRAFT' THEN
    RAISE EXCEPTION 'L1: this first day is % and never changes', lower(s) USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER move_ins_frozen BEFORE UPDATE OR DELETE ON "move_ins" FOR EACH ROW EXECUTE FUNCTION l1_move_in_frozen();
CREATE TRIGGER move_in_rows_frozen BEFORE UPDATE OR DELETE ON "move_in_rows" FOR EACH ROW EXECUTE FUNCTION l1_move_in_frozen();

CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "move_ins" FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "move_ins" FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "move_in_rows" FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "move_in_rows" FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
