-- L1 part 0: the second reading of T16A.
--
-- 1. The day's tax counted a refund on the trading day of its bill, and counted it while it was
--    still waiting (a mobile-money refund is PENDING until its reference is typed). A refund gives
--    tax back on the day it was done. refunds.completed_at is the moment it became COMPLETED,
--    written by the database whichever code path completes it, so no caller can forget it.
ALTER TABLE "refunds" ADD COLUMN "completed_at" TIMESTAMP(3);
UPDATE "refunds" SET "completed_at" = "updated_at" WHERE "status" = 'COMPLETED' AND "completed_at" IS NULL;

CREATE OR REPLACE FUNCTION l1_refund_completed_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'COMPLETED' AND NEW.completed_at IS NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'COMPLETED') THEN
    NEW.completed_at := CURRENT_TIMESTAMP;
  END IF;
  IF NEW.status <> 'COMPLETED' THEN
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER refunds_completed_at BEFORE INSERT OR UPDATE ON "refunds"
  FOR EACH ROW EXECUTE FUNCTION l1_refund_completed_at();

CREATE INDEX "refunds_branch_id_completed_at_idx" ON "refunds"("branch_id", "completed_at");

-- 2. The change log named a row only by id, key or menu_item_id. number_counters has none of
--    them, so every line it wrote had no record. A table may now pass the columns of its key to
--    the trigger, and the record is those values joined by ':'.
-- 3. TRUNCATE emptied a table and wrote no line. It now writes one line for the statement.
ALTER TABLE "change_log" DROP CONSTRAINT "change_log_op_check";
ALTER TABLE "change_log" ADD CONSTRAINT "change_log_op_check" CHECK ("op" IN ('I', 'U', 'D', 'T'));

CREATE OR REPLACE FUNCTION t16a_change_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  r JSONB;
  o JSONB;
  cols TEXT[];
  rid TEXT;
  k TEXT;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    INSERT INTO change_log (org_id, branch_id, record_type, record_id, op, columns)
    VALUES (NULL, NULL, TG_TABLE_NAME, NULL, 'T', NULL);
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' THEN
    r := to_jsonb(OLD);
  ELSE
    r := to_jsonb(NEW);
  END IF;
  IF TG_OP = 'UPDATE' THEN
    o := to_jsonb(OLD);
    SELECT array_agg(c ORDER BY c) INTO cols
      FROM jsonb_object_keys(r) c
     WHERE c NOT IN ('updated_at') AND (o -> c) IS DISTINCT FROM (r -> c);
    -- An update that changed nothing (or only updated_at) leaves no line.
    IF cols IS NULL THEN
      RETURN NULL;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    SELECT array_agg(c ORDER BY c) INTO cols FROM jsonb_object_keys(r) c;
  END IF;
  rid := COALESCE(r ->> 'id', r ->> 'key', r ->> 'menu_item_id');
  IF rid IS NULL AND TG_NARGS > 0 THEN
    FOREACH k IN ARRAY TG_ARGV LOOP
      rid := CASE WHEN rid IS NULL THEN '' ELSE rid || ':' END || COALESCE(r ->> k, '');
    END LOOP;
  END IF;
  INSERT INTO change_log (org_id, branch_id, record_type, record_id, op, columns)
  VALUES (
    COALESCE(r ->> 'org_id', r ->> 'organization_id'),
    r ->> 'branch_id',
    TG_TABLE_NAME,
    rid,
    left(TG_OP, 1),
    cols
  );
  RETURN NULL;
END $$;

DROP TRIGGER t16a_change_line ON "number_counters";
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "number_counters"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line('scope_key', 'kind');

-- The statement trigger for TRUNCATE, on every table that has the row trigger.
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
       AND EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 't16a_change_line')
     ORDER BY c.relname
  LOOP
    EXECUTE format(
      'CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line()',
      t);
  END LOOP;
END $$;
