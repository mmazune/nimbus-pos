-- T17 parts 4, 5, 7 and 8: day flags, kept totals, the nightly comparison, one trail.

ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'MEASURES_DIFFER';

CREATE TYPE "DayFlagKind" AS ENUM ('PUBLIC_HOLIDAY', 'HOLIDAY_EVE', 'PAY_WINDOW', 'TIGHT_WEEK', 'EVENT',
  'MATCH_NIGHT', 'RAIN', 'POWER_CUT', 'CLOSED', 'SOFT_OPENING', 'SEASON');

CREATE TABLE "day_flags" (
    "id" TEXT NOT NULL,
    "org_id" TEXT,
    "branch_id" TEXT,
    "business_day" TEXT NOT NULL,
    "kind" "DayFlagKind" NOT NULL,
    "note" TEXT,
    "set_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMP(3),
    "removed_by_id" TEXT,
    CONSTRAINT "day_flags_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "day_flags_day_shape" CHECK (business_day ~ '^\d{4}-\d{2}-\d{2}$'),
    -- A branch's flag names its organisation; the national calendar names neither.
    CONSTRAINT "day_flags_branch_has_org" CHECK (branch_id IS NULL OR org_id IS NOT NULL),
    CONSTRAINT "day_flags_removed_whole" CHECK ((removed_at IS NULL) = (removed_by_id IS NULL))
);
CREATE INDEX "day_flags_business_day_idx" ON "day_flags"("business_day");
CREATE INDEX "day_flags_org_id_branch_id_business_day_idx" ON "day_flags"("org_id", "branch_id", "business_day");
-- One live flag of a kind per place and day.
CREATE UNIQUE INDEX "day_flags_one_live" ON "day_flags"
  (COALESCE(org_id, ''), COALESCE(branch_id, ''), business_day, kind) WHERE removed_at IS NULL;

CREATE TABLE "day_totals" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "business_day" TEXT NOT NULL,
    "fact" TEXT NOT NULL,
    "section_id" TEXT NOT NULL DEFAULT '',
    "hour" INTEGER NOT NULL DEFAULT -1,
    "method" TEXT NOT NULL DEFAULT '',
    "person_id" TEXT NOT NULL DEFAULT '',
    "item_id" TEXT NOT NULL DEFAULT '',
    "net" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "charged" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "gross" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "tax" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "discounts" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "cost" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "qty" INTEGER NOT NULL DEFAULT 0,
    "count" INTEGER NOT NULL DEFAULT 0,
    "covers" INTEGER NOT NULL DEFAULT 0,
    "no_covers" INTEGER NOT NULL DEFAULT 0,
    "built_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "day_totals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "day_totals_fact_known" CHECK (fact IN ('LINE', 'BILL', 'PAYMENT', 'REFUND', 'VOID')),
    CONSTRAINT "day_totals_hour_range" CHECK (hour BETWEEN -1 AND 23)
);
CREATE UNIQUE INDEX "day_totals_branch_id_business_day_fact_section_id_hour_method_pe_key"
  ON "day_totals"("branch_id", "business_day", "fact", "section_id", "hour", "method", "person_id", "item_id");
CREATE INDEX "day_totals_org_id_business_day_idx" ON "day_totals"("org_id", "business_day");

CREATE TABLE "day_total_builds" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "business_day" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "rows" INTEGER NOT NULL,
    "built_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "day_total_builds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "day_total_builds_why_known" CHECK (why IN ('OPEN', 'CLOSE', 'LATE', 'REBUILD'))
);
CREATE INDEX "day_total_builds_branch_id_business_day_built_at_idx" ON "day_total_builds"("branch_id", "business_day", "built_at");

CREATE TABLE "measure_checks" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "business_day" TEXT NOT NULL,
    "measure_id" TEXT NOT NULL,
    "figure" DECIMAL(18,2),
    "rows_sum" DECIMAL(18,2),
    "kept" DECIMAL(18,2),
    "day_tax" DECIMAL(18,2),
    "differs" BOOLEAN NOT NULL,
    "job_run_id" TEXT,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "measure_checks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "measure_checks_branch_id_business_day_measure_id_idx" ON "measure_checks"("branch_id", "business_day", "measure_id");
CREATE INDEX "measure_checks_org_id_differs_checked_at_idx" ON "measure_checks"("org_id", "differs", "checked_at");

-- The change log (T16A) sees the new records too; a truncate is a change as well.
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "day_flags"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "day_flags"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "day_totals"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "day_totals"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "day_total_builds"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "day_total_builds"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "measure_checks"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "measure_checks"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();

-- A check is kept as it was: never changed, never removed.
CREATE FUNCTION t17_kept_as_written() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'T17: % is kept as written; nothing in it is changed or removed', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER t17_measure_checks_kept BEFORE UPDATE OR DELETE ON "measure_checks"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t17_measure_checks_no_truncate BEFORE TRUNCATE ON "measure_checks"
  FOR EACH STATEMENT EXECUTE FUNCTION t17_kept_as_written();

-- T17 part 8: one trail, unchangeable in raw SQL. The audit log and the change log refuse an
-- UPDATE, a DELETE and a TRUNCATE. (audit_logs_place still fills org and branch on INSERT.)
CREATE TRIGGER t17_audit_logs_kept BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t17_audit_logs_no_truncate BEFORE TRUNCATE ON "audit_logs"
  FOR EACH STATEMENT EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t17_change_log_kept BEFORE UPDATE OR DELETE ON "change_log"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t17_change_log_no_truncate BEFORE TRUNCATE ON "change_log"
  FOR EACH STATEMENT EXECUTE FUNCTION t17_kept_as_written();

-- The trail: one list over both, newest first by its readers. Pay rows are masked by the reader
-- (the API), not here: the view carries the record type so the reader can tell.
CREATE VIEW "the_trail" AS
  SELECT 'audit'::text AS source, a.id, a.org_id, a.branch_id, a.created_at AS at,
         a.actor_user_id AS person_id, a.action AS kind, a.entity_type AS record_type,
         a.entity_id AS record_id, a.metadata AS detail
    FROM audit_logs a
  UNION ALL
  SELECT 'change'::text AS source, c.id::text, c.org_id, c.branch_id, c.at,
         NULL::text AS person_id, ('CHANGE_' || c.op)::text AS kind, c.record_type,
         c.record_id, jsonb_build_object('columns', c.columns, 'tx', c.tx_id) AS detail
    FROM change_log c;

-- OM-7: Uganda's public holidays of 2027 and their eves, the national calendar (org NULL).
-- Dates from the Public Holidays Act's list as written in W10 §7 [PK]: "must be checked against
-- the Act" (08_EVENTS_AND_GUESTS EG-21). Eid al-Fitr and Eid al-Adha move with the moon and are
-- announced by the government each year: they are seeded at their expected dates and say so.
INSERT INTO "day_flags" ("id", "business_day", "kind", "note") VALUES
  ('ug2027-0101', '2027-01-01', 'PUBLIC_HOLIDAY', 'New Year''s Day'),
  ('ug2027-0126', '2027-01-26', 'PUBLIC_HOLIDAY', 'NRM Liberation Day'),
  ('ug2027-0216', '2027-02-16', 'PUBLIC_HOLIDAY', 'Archbishop Janani Luwum Day'),
  ('ug2027-0308', '2027-03-08', 'PUBLIC_HOLIDAY', 'International Women''s Day'),
  ('ug2027-0310', '2027-03-10', 'PUBLIC_HOLIDAY', 'Eid al-Fitr (expected date; confirmed by the government each year)'),
  ('ug2027-0326', '2027-03-26', 'PUBLIC_HOLIDAY', 'Good Friday'),
  ('ug2027-0329', '2027-03-29', 'PUBLIC_HOLIDAY', 'Easter Monday'),
  ('ug2027-0501', '2027-05-01', 'PUBLIC_HOLIDAY', 'Labour Day'),
  ('ug2027-0517', '2027-05-17', 'PUBLIC_HOLIDAY', 'Eid al-Adha (expected date; confirmed by the government each year)'),
  ('ug2027-0603', '2027-06-03', 'PUBLIC_HOLIDAY', 'Uganda Martyrs'' Day'),
  ('ug2027-0609', '2027-06-09', 'PUBLIC_HOLIDAY', 'National Heroes'' Day'),
  ('ug2027-1009', '2027-10-09', 'PUBLIC_HOLIDAY', 'Independence Day'),
  ('ug2027-1225', '2027-12-25', 'PUBLIC_HOLIDAY', 'Christmas Day'),
  ('ug2027-1226', '2027-12-26', 'PUBLIC_HOLIDAY', 'Boxing Day'),
  ('ug2026-1231e', '2026-12-31', 'HOLIDAY_EVE', 'New Year''s Eve'),
  ('ug2027-0125e', '2027-01-25', 'HOLIDAY_EVE', 'Eve of NRM Liberation Day'),
  ('ug2027-0215e', '2027-02-15', 'HOLIDAY_EVE', 'Eve of Archbishop Janani Luwum Day'),
  ('ug2027-0307e', '2027-03-07', 'HOLIDAY_EVE', 'Eve of International Women''s Day'),
  ('ug2027-0309e', '2027-03-09', 'HOLIDAY_EVE', 'Eve of Eid al-Fitr (expected)'),
  ('ug2027-0325e', '2027-03-25', 'HOLIDAY_EVE', 'Eve of Good Friday'),
  ('ug2027-0430e', '2027-04-30', 'HOLIDAY_EVE', 'Eve of Labour Day'),
  ('ug2027-0516e', '2027-05-16', 'HOLIDAY_EVE', 'Eve of Eid al-Adha (expected)'),
  ('ug2027-0602e', '2027-06-02', 'HOLIDAY_EVE', 'Eve of Uganda Martyrs'' Day'),
  ('ug2027-0608e', '2027-06-08', 'HOLIDAY_EVE', 'Eve of National Heroes'' Day'),
  ('ug2027-1008e', '2027-10-08', 'HOLIDAY_EVE', 'Eve of Independence Day'),
  ('ug2027-1224e', '2027-12-24', 'HOLIDAY_EVE', 'Christmas Eve'),
  ('ug2027-1231e', '2027-12-31', 'HOLIDAY_EVE', 'New Year''s Eve');
