-- T19 parts 1 to 6: roles a business owns, roles held with dates, extras and removals, stand-ins,
-- limits that add up, drawer counts, the rights log, and the fields of one way to ask.
-- New tables carry both change-log triggers (T16A); the rights log is kept as written.

-- ── Part 1: roles a business owns ──
ALTER TABLE "roles" ADD COLUMN "org_id" TEXT;
ALTER TABLE "roles" ADD COLUMN "replaces_id" TEXT;
ALTER TABLE "roles" ADD COLUMN "made_from_id" TEXT;
ALTER TABLE "roles" ADD COLUMN "put_away_at" TIMESTAMP(3);
ALTER TABLE "roles" ADD COLUMN "put_away_by_id" TEXT;
DROP INDEX "roles_name_key";
-- A name is unique among the shipped roles, and within one business.
CREATE UNIQUE INDEX "roles_shipped_name_key" ON "roles"("name") WHERE "org_id" IS NULL;
CREATE UNIQUE INDEX "roles_org_name_key" ON "roles"("org_id", "name") WHERE "org_id" IS NOT NULL;
-- One business version of a shipped role per business.
CREATE UNIQUE INDEX "roles_org_replaces_key" ON "roles"("org_id", "replaces_id")
  WHERE "org_id" IS NOT NULL AND "replaces_id" IS NOT NULL;
CREATE INDEX "roles_org_id_idx" ON "roles"("org_id");

ALTER TABLE "user_roles" ADD COLUMN "valid_from" TIMESTAMP(3);
ALTER TABLE "user_roles" ADD COLUMN "valid_to" TIMESTAMP(3);
ALTER TABLE "user_roles" ADD COLUMN "given_by_id" TEXT;

-- A role with no organisation gets its own from the person's memberships. One organisation: the
-- row is stamped with it. Several: the row takes the first and a row is added for each other.
-- None: the row is left as it is, counts nowhere (the resolver needs an active membership at the
-- branch), and is counted here and listed in the report.
DO $$
DECLARE
  stamped INT := 0;
  added INT := 0;
  left_alone INT := 0;
BEGIN
  WITH orgs AS (
    SELECT ur.id, array_agg(DISTINCT m.organization_id ORDER BY m.organization_id) AS os
    FROM "user_roles" ur
    JOIN "memberships" m ON m.user_id = ur.user_id
    WHERE ur.org_id IS NULL
    GROUP BY ur.id
  ), ins AS (
    INSERT INTO "user_roles" (id, user_id, role_id, org_id, branch_id, created_at)
    SELECT 't19ur_' || md5(ur.id || o.org), ur.user_id, ur.role_id, o.org, NULL, ur.created_at
    FROM "user_roles" ur
    JOIN orgs ON orgs.id = ur.id
    CROSS JOIN LATERAL unnest(orgs.os[2:]) AS o(org)
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT count(*) INTO added FROM ins;

  WITH orgs AS (
    SELECT ur.id, min(m.organization_id) AS org
    FROM "user_roles" ur
    JOIN "memberships" m ON m.user_id = ur.user_id
    WHERE ur.org_id IS NULL
    GROUP BY ur.id
  ), upd AS (
    UPDATE "user_roles" ur SET org_id = orgs.org
    FROM orgs
    WHERE ur.id = orgs.id
      AND NOT EXISTS (
        SELECT 1 FROM "user_roles" x
        WHERE x.user_id = ur.user_id AND x.role_id = ur.role_id
          AND x.org_id = orgs.org AND x.branch_id IS NOT DISTINCT FROM ur.branch_id
      )
    RETURNING 1
  )
  SELECT count(*) INTO stamped FROM upd;

  SELECT count(*) INTO left_alone FROM "user_roles" WHERE org_id IS NULL;
  RAISE NOTICE 'T19 part 1: % roles stamped with their organisation, % added for a further organisation, % left with none (they count nowhere)', stamped, added, left_alone;
END $$;

-- ── Part 4: limits per evening, the venue's to change (S-12, S-15, V3-62) ──
ALTER TABLE "org_settings" ADD COLUMN "give_away_evening_limit" DECIMAL(18,2) NOT NULL DEFAULT 50000;
ALTER TABLE "org_settings" ADD COLUMN "take_off_evening_limit" DECIMAL(18,2) NOT NULL DEFAULT 100000;
ALTER TABLE "org_settings" ADD COLUMN "act_alone_evening_limit" DECIMAL(18,2) NOT NULL DEFAULT 50000;
ALTER TABLE "org_settings" ADD COLUMN "pay_out_second_name_above" DECIMAL(18,2) NOT NULL DEFAULT 20000;
ALTER TABLE "org_settings" ADD COLUMN "pay_out_one_name_evening_limit" DECIMAL(18,2) NOT NULL DEFAULT 60000;

-- ── Part 5: one way to ask ──
ALTER TABLE "approval_requests" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "approval_requests" ADD COLUMN "climbed_to_id" TEXT;
ALTER TABLE "approval_requests" ADD COLUMN "acted_alone" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "approval_requests" ADD COLUMN "checked_by_id" TEXT;
ALTER TABLE "approval_requests" ADD COLUMN "checked_at" TIMESTAMP(3);

-- ── New records ──
CREATE TYPE "GrantEffect" AS ENUM ('ADD', 'REMOVE');
CREATE TYPE "GrantStatus" AS ENUM ('WAITING', 'ACTIVE', 'ENDED', 'TAKEN_BACK', 'REFUSED');
CREATE TYPE "LimitPer" AS ENUM ('ACT', 'EVENING');
CREATE TYPE "StandInStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'DECLINED', 'ENDED');
CREATE TYPE "MoneyCountKind" AS ENUM ('CHECK', 'TAKE_OVER');

CREATE TABLE "person_grants" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "effect" "GrantEffect" NOT NULL,
    "limit_amount" DECIMAL(18,2),
    "limit_per" "LimitPer",
    "from_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "until_at" TIMESTAMP(3),
    "given_by_id" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "status" "GrantStatus" NOT NULL DEFAULT 'ACTIVE',
    "second_by_id" TEXT,
    "second_at" TIMESTAMP(3),
    "approval_id" TEXT,
    "may_pass_on" BOOLEAN NOT NULL DEFAULT false,
    "ended_at" TIMESTAMP(3),
    "ended_by_id" TEXT,
    "end_why" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "person_grants_pkey" PRIMARY KEY ("id"),
    -- Nobody gives a right to themselves (RS15), in the database too.
    CONSTRAINT "person_grants_not_to_oneself" CHECK ("user_id" <> "given_by_id"),
    CONSTRAINT "person_grants_dates" CHECK ("until_at" IS NULL OR "until_at" > "from_at")
);
CREATE INDEX "person_grants_org_id_branch_id_user_id_status_idx" ON "person_grants"("org_id", "branch_id", "user_id", "status");
CREATE INDEX "person_grants_user_id_idx" ON "person_grants"("user_id");

CREATE TABLE "stand_ins" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "covered_user_id" TEXT NOT NULL,
    "stand_in_user_id" TEXT NOT NULL,
    "from_at" TIMESTAMP(3) NOT NULL,
    "until_at" TIMESTAMP(3) NOT NULL,
    "set_by_id" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "left_out" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "StandInStatus" NOT NULL DEFAULT 'OFFERED',
    "accepted_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "ended_by_id" TEXT,
    "end_why" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "stand_ins_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "stand_ins_two_people" CHECK ("covered_user_id" <> "stand_in_user_id"),
    CONSTRAINT "stand_ins_dates" CHECK ("until_at" > "from_at")
);
CREATE INDEX "stand_ins_org_id_branch_id_stand_in_user_id_status_idx" ON "stand_ins"("org_id", "branch_id", "stand_in_user_id", "status");
CREATE INDEX "stand_ins_covered_user_id_idx" ON "stand_ins"("covered_user_id");

CREATE TABLE "rights_changes" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "actor_id" TEXT,
    "for_user_id" TEXT,
    "role_id" TEXT,
    "what" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "why" TEXT,
    "second_by_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "rights_changes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "rights_changes_org_id_branch_id_at_idx" ON "rights_changes"("org_id", "branch_id", "at");
CREATE INDEX "rights_changes_for_user_id_at_idx" ON "rights_changes"("for_user_id", "at");

CREATE TABLE "limit_uses" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "business_day" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "how" TEXT NOT NULL,
    "by_user_id" TEXT NOT NULL,
    "subject_type" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "approval_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "limit_uses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "limit_uses_amount" CHECK ("amount" > 0)
);
CREATE INDEX "limit_uses_branch_id_user_id_code_business_day_idx" ON "limit_uses"("branch_id", "user_id", "code", "business_day");

CREATE TABLE "money_counts" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "till_session_id" TEXT NOT NULL,
    "kind" "MoneyCountKind" NOT NULL,
    "counted_by_id" TEXT NOT NULL,
    "second_by_id" TEXT NOT NULL,
    "counted" DECIMAL(18,2) NOT NULL,
    "expected" DECIMAL(18,2) NOT NULL,
    "difference" DECIMAL(18,2) NOT NULL,
    "why" TEXT,
    "new_till_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "money_counts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "money_counts_two_people" CHECK ("counted_by_id" <> "second_by_id")
);
CREATE INDEX "money_counts_branch_id_created_at_idx" ON "money_counts"("branch_id", "created_at");
CREATE INDEX "money_counts_till_session_id_idx" ON "money_counts"("till_session_id");

-- Change-log lines (T16A) on every new table.
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "person_grants"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "person_grants"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "stand_ins"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "stand_ins"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "rights_changes"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "rights_changes"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "limit_uses"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "limit_uses"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "money_counts"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "money_counts"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();

-- Part 8: the rights log is kept as written; a limit used is never changed (it is the evening's
-- record); a drawer count is never changed.
CREATE TRIGGER t19_rights_changes_kept BEFORE UPDATE OR DELETE ON "rights_changes"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t19_rights_changes_kept_truncate BEFORE TRUNCATE ON "rights_changes"
  FOR EACH STATEMENT EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t19_limit_uses_kept BEFORE UPDATE OR DELETE ON "limit_uses"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
CREATE TRIGGER t19_money_counts_kept BEFORE UPDATE OR DELETE ON "money_counts"
  FOR EACH ROW EXECUTE FUNCTION t17_kept_as_written();
