-- T21A: the day, from the first act to the signature. New tables and columns only; no existing
-- migration is changed. Days closed before T21A keep their state: CLOSED, numbered in date order,
-- marked BEFORE_T21A, their report kept as version 1.

-- Part 2: the life of a day.
ALTER TABLE "business_days"
  ADD COLUMN "number" INTEGER,
  ADD COLUMN "opened_at" TIMESTAMP(3),
  ADD COLUMN "opened_by_id" TEXT,
  ADD COLUMN "opened_how" TEXT,
  ADD COLUMN "closing_at" TIMESTAMP(3),
  ADD COLUMN "closer_id" TEXT,
  ADD COLUMN "closed_how" TEXT,
  ADD COLUMN "close_second_id" TEXT,
  ADD COLUMN "close_why" TEXT,
  ADD COLUMN "close_state" JSONB,
  ADD COLUMN "report_version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "late_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "signed_at" TIMESTAMP(3),
  ADD COLUMN "signed_by_id" TEXT;
ALTER TABLE "business_days" ALTER COLUMN "status" SET DEFAULT 'OPEN';
ALTER TABLE "business_days" ALTER COLUMN "closed_by_id" DROP NOT NULL;
ALTER TABLE "business_days" ALTER COLUMN "closed_at" DROP NOT NULL;
ALTER TABLE "business_days" ALTER COLUMN "closed_at" DROP DEFAULT;
ALTER TABLE "business_days" ALTER COLUMN "report" DROP NOT NULL;

-- The days closed before: numbered in date order per branch; opened at their cut-off start.
WITH n AS (
  SELECT "id", row_number() OVER (PARTITION BY "branch_id" ORDER BY "day") AS k FROM "business_days"
)
UPDATE "business_days" b
   SET "number" = n.k,
       "status" = 'CLOSED',
       "opened_how" = 'BEFORE_T21A',
       "closed_how" = 'BY_HAND',
       "report_version" = 1
  FROM n WHERE n."id" = b."id";

ALTER TABLE "business_days" ADD CONSTRAINT "business_days_status_check"
  CHECK ("status" IN ('OPEN', 'CLOSING', 'CLOSED', 'SIGNED'));
ALTER TABLE "business_days" ADD CONSTRAINT "business_days_closed_has_report"
  CHECK ("status" NOT IN ('CLOSED', 'SIGNED') OR ("report" IS NOT NULL AND "closed_at" IS NOT NULL));
CREATE UNIQUE INDEX "business_days_branch_id_number_key" ON "business_days"("branch_id", "number");
CREATE INDEX "business_days_branch_id_status_idx" ON "business_days"("branch_id", "status");

-- Part 6: every version of a day's report. Version 1 of the days closed before is their report.
CREATE TABLE "day_report_versions" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "business_day_id" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "why" TEXT NOT NULL,
  "report" JSONB NOT NULL,
  "late_count" INTEGER NOT NULL DEFAULT 0,
  "made_by_id" TEXT,
  "made_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "day_report_versions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "day_report_versions_business_day_id_version_key" ON "day_report_versions"("business_day_id", "version");
CREATE INDEX "day_report_versions_branch_id_day_idx" ON "day_report_versions"("branch_id", "day");
INSERT INTO "day_report_versions" ("id", "org_id", "branch_id", "business_day_id", "day", "version", "why", "report", "made_by_id", "made_at")
SELECT 'drv_' || "id", "org_id", "branch_id", "id", "day", 1, 'CLOSE', "report", "closed_by_id", "closed_at"
  FROM "business_days" WHERE "report" IS NOT NULL;

-- Part 7: the signature.
CREATE TABLE "day_signatures" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "business_day_id" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "what" TEXT NOT NULL,
  "by_user_id" TEXT NOT NULL,
  "second_by_id" TEXT,
  "why" TEXT,
  "ticks" JSONB,
  "figures" JSONB NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "day_signatures_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "day_signatures_what_check" CHECK ("what" IN ('SIGNED', 'REOPENED'))
);
CREATE INDEX "day_signatures_branch_id_day_idx" ON "day_signatures"("branch_id", "day");

-- Part 8: the phones and the card machine, read once for the house.
CREATE TABLE "house_reads" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "business_day" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "by_user_id" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "previous_id" TEXT,
  "sent_back_at" TIMESTAMP(3),
  "sent_back_by_id" TEXT,
  "sent_back_why" TEXT,
  CONSTRAINT "house_reads_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "house_reads_source_check" CHECK ("source" IN ('MTN', 'AIRTEL', 'CARD')),
  CONSTRAINT "house_reads_amount_check" CHECK ("amount" >= 0)
);
CREATE UNIQUE INDEX "house_reads_previous_id_key" ON "house_reads"("previous_id");
CREATE INDEX "house_reads_branch_id_business_day_idx" ON "house_reads"("branch_id", "business_day");
-- One read standing per source and day: another only after it was sent back.
CREATE UNIQUE INDEX "house_reads_one_standing" ON "house_reads"("branch_id", "business_day", "source") WHERE "sent_back_at" IS NULL;

-- Part 6: entries into a day after it closed.
CREATE TABLE "past_day_entries" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "business_day" TEXT NOT NULL,
  "posted_day" TEXT NOT NULL,
  "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "device_at" TIMESTAMP(3),
  "reason_code" TEXT NOT NULL,
  "reason_words" TEXT,
  "entered_by_id" TEXT NOT NULL,
  "second_by_id" TEXT,
  "state" TEXT NOT NULL DEFAULT 'WAITING',
  "subject_type" TEXT,
  "subject_id" TEXT,
  "points_at_type" TEXT,
  "points_at_id" TEXT,
  "amount" DECIMAL(18,2),
  "payload" JSONB,
  "approval_id" TEXT,
  "decided_at" TIMESTAMP(3),
  CONSTRAINT "past_day_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "past_day_entries_kind_check" CHECK ("kind" IN ('LATE', 'BACKDATED', 'ADJUSTMENT')),
  CONSTRAINT "past_day_entries_state_check" CHECK ("state" IN ('WAITING', 'ACCEPTED', 'REFUSED')),
  -- RS31: a back-dated entry is never a sale or a payment.
  CONSTRAINT "past_day_entries_backdated_not_money" CHECK ("kind" <> 'BACKDATED' OR COALESCE("subject_type", '') NOT IN ('Order', 'Payment')),
  -- Both people: the second is never the one who entered it.
  CONSTRAINT "past_day_entries_two_people" CHECK ("second_by_id" IS NULL OR "second_by_id" <> "entered_by_id")
);
CREATE INDEX "past_day_entries_branch_id_business_day_idx" ON "past_day_entries"("branch_id", "business_day");
CREATE INDEX "past_day_entries_branch_id_posted_day_idx" ON "past_day_entries"("branch_id", "posted_day");

-- Part 5: papers handed in.
CREATE TABLE "handed_in" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "business_day" TEXT NOT NULL,
  "form" TEXT NOT NULL,
  "by_user_id" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'DRAFT',
  "to_level" TEXT NOT NULL,
  "first_level" TEXT NOT NULL,
  "urgent" BOOLEAN NOT NULL DEFAULT false,
  "climbs_at" TIMESTAMP(3),
  "climbed_at" TIMESTAMP(3),
  "subject_type" TEXT,
  "subject_id" TEXT,
  "previous_id" TEXT,
  "with_user_id" TEXT,
  "figures" JSONB,
  "answers" JSONB,
  "private" JSONB,
  "wrong" JSONB,
  "difference" DECIMAL(18,2),
  "sent_at" TIMESTAMP(3),
  "back_count" INTEGER NOT NULL DEFAULT 0,
  "accepted_at" TIMESTAMP(3),
  "accepted_by_id" TEXT,
  "accepted_how" TEXT,
  "settled_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "handed_in_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "handed_in_form_check" CHECK ("form" IN ('DC', 'SR', 'DR', 'IN')),
  CONSTRAINT "handed_in_state_check" CHECK ("state" IN ('DRAFT', 'SENT', 'BACK', 'ACCEPTED', 'SETTLED')),
  -- Law 1: nobody checks their own.
  CONSTRAINT "handed_in_not_own" CHECK ("accepted_by_id" IS NULL OR "accepted_by_id" <> "by_user_id")
);
CREATE UNIQUE INDEX "handed_in_previous_id_key" ON "handed_in"("previous_id");
CREATE INDEX "handed_in_branch_id_business_day_form_idx" ON "handed_in"("branch_id", "business_day", "form");
CREATE INDEX "handed_in_branch_id_state_to_level_idx" ON "handed_in"("branch_id", "state", "to_level");

-- Law 2: what was sent never changes.
CREATE FUNCTION "t21a_handed_in_frozen"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."sent_at" IS NOT NULL AND (
       NEW."figures" IS DISTINCT FROM OLD."figures"
    OR NEW."answers" IS DISTINCT FROM OLD."answers"
    OR NEW."private" IS DISTINCT FROM OLD."private"
    OR NEW."sent_at" IS DISTINCT FROM OLD."sent_at"
    OR NEW."by_user_id" IS DISTINCT FROM OLD."by_user_id"
    OR NEW."difference" IS DISTINCT FROM OLD."difference") THEN
    RAISE EXCEPTION 'T21A law 2: a paper that was sent never changes (%)', OLD."id" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "handed_in_frozen" BEFORE UPDATE ON "handed_in"
  FOR EACH ROW EXECUTE FUNCTION "t21a_handed_in_frozen"();

CREATE TABLE "handed_in_events" (
  "id" TEXT NOT NULL,
  "handed_in_id" TEXT NOT NULL,
  "what" TEXT NOT NULL,
  "by_user_id" TEXT,
  "words" TEXT,
  "to_level" TEXT,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "handed_in_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "handed_in_events_handed_in_id_at_idx" ON "handed_in_events"("handed_in_id", "at");

-- Append-only, like the other logs: a change or a removal is refused.
CREATE FUNCTION "t21a_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'T21A: % is append-only', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER "handed_in_events_append_only" BEFORE UPDATE OR DELETE ON "handed_in_events"
  FOR EACH ROW EXECUTE FUNCTION "t21a_append_only"();
CREATE TRIGGER "day_report_versions_append_only" BEFORE UPDATE OR DELETE ON "day_report_versions"
  FOR EACH ROW EXECUTE FUNCTION "t21a_append_only"();
CREATE TRIGGER "day_signatures_append_only" BEFORE UPDATE OR DELETE ON "day_signatures"
  FOR EACH ROW EXECUTE FUNCTION "t21a_append_only"();

-- Law 2 for the day: version 1 of a closed day never changes.
CREATE FUNCTION "t21a_day_report_frozen"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."report" IS NOT NULL AND NEW."report" IS DISTINCT FROM OLD."report" THEN
    RAISE EXCEPTION 'T21A: version 1 of the report of % never changes', OLD."day" USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "business_days_report_frozen" BEFORE UPDATE ON "business_days"
  FOR EACH ROW EXECUTE FUNCTION "t21a_day_report_frozen"();

CREATE TABLE "confirmations" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "handed_in_id" TEXT NOT NULL,
  "person_id" TEXT NOT NULL,
  "sentence" TEXT NOT NULL,
  "answer" TEXT,
  "words" TEXT,
  "asked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "answered_at" TIMESTAMP(3),
  CONSTRAINT "confirmations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "confirmations_answer_check" CHECK ("answer" IS NULL OR "answer" IN ('YES', 'NO'))
);
CREATE INDEX "confirmations_person_id_answered_at_idx" ON "confirmations"("person_id", "answered_at");

CREATE TABLE "follow_ups" (
  "id" TEXT NOT NULL,
  "org_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "business_day" TEXT NOT NULL,
  "from_type" TEXT NOT NULL,
  "from_id" TEXT NOT NULL,
  "who_id" TEXT,
  "what" TEXT NOT NULL,
  "by_when" TIMESTAMP(3) NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'OPEN',
  "done_at" TIMESTAMP(3),
  "done_by_id" TEXT,
  "done_words" TEXT,
  "created_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "follow_ups_state_check" CHECK ("state" IN ('OPEN', 'DONE')),
  CONSTRAINT "follow_ups_done_has_words" CHECK ("state" = 'OPEN' OR ("done_at" IS NOT NULL AND length(trim(COALESCE("done_words", ''))) > 1))
);
CREATE INDEX "follow_ups_branch_id_state_idx" ON "follow_ups"("branch_id", "state");
CREATE INDEX "follow_ups_from_type_from_id_idx" ON "follow_ups"("from_type", "from_id");

-- Part 1: one PIN, found per branch.
CREATE TABLE "person_pins" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "branch_id" TEXT NOT NULL,
  "lookup_hash" TEXT NOT NULL,
  "set_how" TEXT NOT NULL,
  "set_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "person_pins_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "person_pins_branch_id_lookup_hash_key" ON "person_pins"("branch_id", "lookup_hash");
CREATE UNIQUE INDEX "person_pins_user_id_branch_id_key" ON "person_pins"("user_id", "branch_id");
-- The PINs set before: the lookup was made with one branch, which is not kept on the person. It
-- is the branch of the last PIN set-up the person used, where one exists. Where none exists (a
-- seeded PIN), nothing is written: the one function still finds it by the old lookup, and the
-- first sign-in with it carries it to the person's other branches (T21A-D15).
INSERT INTO "person_pins" ("id", "user_id", "branch_id", "lookup_hash", "set_how", "set_at")
SELECT 'pp_' || md5(u."id" || t."branch_id"), u."id", t."branch_id", u."pin_lookup_hash", 'BEFORE_T21A', COALESCE(u."last_pin_changed_at", CURRENT_TIMESTAMP)
  FROM "users" u
  JOIN LATERAL (
    SELECT "branch_id" FROM "pin_setup_tokens" s
     WHERE s."user_id" = u."id" AND s."consumed_at" IS NOT NULL
     ORDER BY s."consumed_at" DESC LIMIT 1
  ) t ON true
 WHERE u."pin_lookup_hash" IS NOT NULL
ON CONFLICT DO NOTHING;

-- Part 2: each written fact stands on its business day.
ALTER TABLE "refunds" ADD COLUMN "business_day" TEXT;
ALTER TABLE "till_sessions" ADD COLUMN "business_day" TEXT;
ALTER TABLE "cash_movements" ADD COLUMN "business_day" TEXT;
ALTER TABLE "money_counts" ADD COLUMN "business_day" TEXT;
ALTER TABLE "attendance_records" ADD COLUMN "business_day" TEXT;
ALTER TABLE "stock_movements" ADD COLUMN "business_day" TEXT;
ALTER TABLE "stock_counts" ADD COLUMN "business_day" TEXT;
ALTER TABLE "stock_adjustments" ADD COLUMN "business_day" TEXT;
ALTER TABLE "deliveries" ADD COLUMN "business_day" TEXT;
CREATE INDEX "refunds_branch_id_business_day_idx" ON "refunds"("branch_id", "business_day");
CREATE INDEX "till_sessions_branch_id_business_day_idx" ON "till_sessions"("branch_id", "business_day");
CREATE INDEX "stock_movements_branch_id_business_day_idx" ON "stock_movements"("branch_id", "business_day");

-- The alerts of the day (staff-alerts/alert-kinds.ts has a row for each).
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'DAY_CLOSER_NAMED';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'DAY_CLOSED';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'PAPER_TO_CHECK';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'PAPER_CLIMBED';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'PAPER_BACK';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'LATE_ENTRY_WAITING';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'DAYS_NOT_SIGNED';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'FOLLOW_UP_LATE';

-- The clock's new beat (T21A-D5): a day with nothing left closes by itself; papers climb.
INSERT INTO "jobs" ("code", "name", "what", "scope", "catch_up", "every_minutes", "at_local", "lease_seconds") VALUES
  ('days.tick', 'The day''s own beat', 'Each branch: a day past its cut-off with nothing left closes by itself; papers nobody read climb; days unsigned after 3 days are told to the owner', 'BRANCH', 'ONCE', 5, NULL, 300)
ON CONFLICT DO NOTHING;

-- T21A: the new rights (rights.ts, "T21A" lines) and their holders among the shipped roles, where
-- no seed runs again. The seed does the same from rights.ts; both leave what is there.
CREATE TEMP TABLE t21a_keys (action TEXT, description TEXT, holders TEXT[]) ON COMMIT DROP;
INSERT INTO t21a_keys VALUES
  ('pos:day:open', 'Open the next day by hand, before its cut-off (it opens by itself at the first act otherwise)', ARRAY['Owner','Manager']),
  ('pos:day:close', 'Close the day, name who closes tonight, carry every open tab to tomorrow in one act', ARRAY['Owner','Manager']),
  ('pos:day:force-close', 'Close the day with things left, with a second name and a reason: each thing left becomes a follow-up', ARRAY['Owner','Manager']),
  ('pos:day:report:sign', 'Sign a closed day (never the person who closed it); L2 posts from the signature', ARRAY['Owner','Manager','Accountant']),
  ('pos:day:reopen', 'Open a signed day again, with a second person and a reason: 1 day back for the manager, 3 for the accountant', ARRAY['Owner','Manager','Accountant']),
  ('pos:day:reads:write', 'Read MTN, Airtel or the card machine once for the house, blind (V3-80)', ARRAY['Owner','Manager','Supervisor','Cashier']),
  ('pos:reports:day:read', 'A day''s state, its report and versions, the month''s days, and the reads'' differences after the close', ARRAY['Owner','Manager','Accountant']),
  ('pos:period:closed-day:post', 'Post a back-dated entry or an adjustment into a closed day, or be its second person (RS35)', ARRAY['Owner','Manager','Accountant']),
  ('pos:period:offline:accept-late', 'Let a late entry in (rung that night, arrived later) as its second person (RS35)', ARRAY['Owner','Manager','Accountant']),
  ('pos:period:backdate:stock', 'Enter a stock count, waste or delivery into a closed day, back-dated (never a sale or a payment)', ARRAY['Owner','Manager','Accountant','Stock Manager','Store Manager']),
  ('pos:handin:read', 'Read the papers handed in that one may see: one''s own, and what the table of T21A allows by role and state', ARRAY['Owner','Manager','Accountant','Supervisor','Cashier','Waiter','Chef','Bartender','Stock Manager','Procurement','Event Manager','Host','Runner','Head Chef','Head Bartender','Store Manager']),
  ('pos:handin:write', 'Hand in a paper: a drawer count, a shift report, a day report or an incident', ARRAY['Owner','Manager','Accountant','Supervisor','Cashier','Waiter','Chef','Bartender','Stock Manager','Procurement','Event Manager','Host','Runner','Head Chef','Head Bartender','Store Manager']),
  ('pos:handin:check', 'Check a paper handed in by somebody else: accept it, or send it back once with a question', ARRAY['Owner','Manager','Supervisor']);

INSERT INTO permissions (id, action, description, created_at, updated_at)
SELECT 't21ap_' || md5(k.action), k.action, k.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM t21a_keys k
 WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.action = k.action);

INSERT INTO role_permissions (id, role_id, permission_id, created_at)
SELECT 't21arp_' || md5(r.id || p.id), r.id, p.id, CURRENT_TIMESTAMP
  FROM t21a_keys k
  JOIN permissions p ON p.action = k.action
  JOIN roles r ON r.name = ANY(k.holders) AND r.org_id IS NULL
 WHERE NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
