-- T16A parts 10 and 11: new roles, the waiting list, the change log and the audit log's
-- organisation and branch. New objects only; nothing existing is rewritten.

-- Part 10: the new roles (13 part 3). The roles themselves and their rights come from the seed.
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'HOST';
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'RUNNER';
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'HEAD_CHEF';
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'HEAD_BARTENDER';
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'STORE_MANAGER';

-- Part 10: the waiting list.
CREATE TYPE "WaitStatus" AS ENUM ('WAITING', 'SEATED', 'LEFT');

CREATE TABLE "waiting_entries" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "trading_day" TEXT,
    "name" TEXT NOT NULL,
    "guests" INTEGER NOT NULL,
    "phone" TEXT,
    "told_minutes" INTEGER NOT NULL,
    "status" "WaitStatus" NOT NULL DEFAULT 'WAITING',
    "table_id" TEXT,
    "added_by_id" TEXT NOT NULL,
    "seated_at" TIMESTAMP(3),
    "left_at" TIMESTAMP(3),
    "done_by_id" TEXT,
    "phone_wiped_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "waiting_entries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "waiting_entries_branch_id_trading_day_status_idx" ON "waiting_entries"("branch_id", "trading_day", "status");
ALTER TABLE "waiting_entries" ADD CONSTRAINT "waiting_entries_guests_check" CHECK ("guests" BETWEEN 1 AND 500);
ALTER TABLE "waiting_entries" ADD CONSTRAINT "waiting_entries_told_check" CHECK ("told_minutes" BETWEEN 0 AND 600);

-- Part 11: the audit log gets its organisation and branch.
ALTER TABLE "audit_logs" ADD COLUMN "org_id" TEXT, ADD COLUMN "branch_id" TEXT;
CREATE INDEX "audit_logs_org_id_branch_id_created_at_idx" ON "audit_logs"("org_id", "branch_id", "created_at");

CREATE OR REPLACE FUNCTION t16a_audit_place() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  b TEXT;
BEGIN
  IF NEW.branch_id IS NULL AND NEW.metadata IS NOT NULL AND jsonb_typeof(NEW.metadata::jsonb) = 'object' THEN
    b := NEW.metadata::jsonb ->> 'branchId';
    IF b IS NOT NULL AND EXISTS (SELECT 1 FROM branches WHERE id = b) THEN
      NEW.branch_id := b;
    END IF;
  END IF;
  IF NEW.branch_id IS NULL AND NEW.actor_user_id IS NOT NULL THEN
    SELECT m.branch_id, m.organization_id INTO NEW.branch_id, NEW.org_id
      FROM memberships m
     WHERE m.user_id = NEW.actor_user_id
     ORDER BY m.is_default_branch DESC, m.created_at ASC
     LIMIT 1;
  END IF;
  IF NEW.org_id IS NULL AND NEW.branch_id IS NOT NULL THEN
    SELECT organization_id INTO NEW.org_id FROM branches WHERE id = NEW.branch_id;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER audit_logs_place BEFORE INSERT ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION t16a_audit_place();

-- Lines already written: from their metadata, then from the actor's default branch.
UPDATE "audit_logs" a SET "branch_id" = a.metadata::jsonb ->> 'branchId'
 WHERE a."branch_id" IS NULL AND a.metadata IS NOT NULL AND jsonb_typeof(a.metadata::jsonb) = 'object'
   AND EXISTS (SELECT 1 FROM branches b WHERE b.id = a.metadata::jsonb ->> 'branchId');
UPDATE "audit_logs" a SET "branch_id" = m.branch_id
  FROM (SELECT DISTINCT ON (user_id) user_id, branch_id FROM memberships
         ORDER BY user_id, is_default_branch DESC, created_at ASC) m
 WHERE a."branch_id" IS NULL AND a."actor_user_id" = m.user_id;
UPDATE "audit_logs" a SET "org_id" = b.organization_id
  FROM branches b WHERE a."org_id" IS NULL AND a."branch_id" = b.id;

-- Part 11: the change log. One line for every write to every table, in the same transaction,
-- naming the record and the columns that changed, never their values.
CREATE TABLE "change_log" (
    "id" BIGSERIAL NOT NULL,
    "org_id" TEXT,
    "branch_id" TEXT,
    "record_type" TEXT NOT NULL,
    "record_id" TEXT,
    "op" CHAR(1) NOT NULL,
    "columns" TEXT[],
    "tx_id" BIGINT NOT NULL DEFAULT txid_current(),
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "change_log_record_type_record_id_idx" ON "change_log"("record_type", "record_id");
CREATE INDEX "change_log_org_id_branch_id_at_idx" ON "change_log"("org_id", "branch_id", "at");
ALTER TABLE "change_log" ADD CONSTRAINT "change_log_op_check" CHECK ("op" IN ('I', 'U', 'D'));

CREATE OR REPLACE FUNCTION t16a_change_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  r JSONB;
  o JSONB;
  cols TEXT[];
BEGIN
  IF TG_OP = 'DELETE' THEN
    r := to_jsonb(OLD);
  ELSE
    r := to_jsonb(NEW);
  END IF;
  IF TG_OP = 'UPDATE' THEN
    o := to_jsonb(OLD);
    SELECT array_agg(k ORDER BY k) INTO cols
      FROM jsonb_object_keys(r) k
     WHERE k NOT IN ('updated_at') AND (o -> k) IS DISTINCT FROM (r -> k);
    -- An update that changed nothing (or only updated_at) leaves no line.
    IF cols IS NULL THEN
      RETURN NULL;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    SELECT array_agg(k ORDER BY k) INTO cols FROM jsonb_object_keys(r) k;
  END IF;
  INSERT INTO change_log (org_id, branch_id, record_type, record_id, op, columns)
  VALUES (
    COALESCE(r ->> 'org_id', r ->> 'organization_id'),
    r ->> 'branch_id',
    TG_TABLE_NAME,
    COALESCE(r ->> 'id', r ->> 'key', r ->> 'menu_item_id'),
    left(TG_OP, 1),
    cols
  );
  RETURN NULL;
END $$;

-- On every table there is now, but the log itself and Prisma's own.
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN
    SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
       AND c.relname NOT IN ('change_log', '_prisma_migrations')
     ORDER BY c.relname
  LOOP
    EXECUTE format(
      'CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION t16a_change_line()',
      t);
  END LOOP;
END $$;
