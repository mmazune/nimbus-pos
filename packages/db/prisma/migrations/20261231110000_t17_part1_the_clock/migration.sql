-- T17 part 1: the clock. What runs by itself (jobs) and each time it runs (job_runs).
-- A run's key is job + venue (scope) + due time; a claim takes FOR UPDATE SKIP LOCKED, a lease
-- and a fencing token (apps/api/src/modules/jobs/job-runner.ts).

CREATE TYPE "JobScope" AS ENUM ('GLOBAL', 'ORG', 'BRANCH');
CREATE TYPE "JobCatchUp" AS ENUM ('EACH_DAY', 'ONCE');
CREATE TYPE "JobRunState" AS ENUM ('DUE', 'RUNNING', 'DONE', 'FAILED', 'GAVE_UP');

CREATE TABLE "jobs" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "scope" "JobScope" NOT NULL,
    "catch_up" "JobCatchUp" NOT NULL,
    -- How often (minutes), or a clock time of the venue ("02:00"): one of the two.
    "every_minutes" INTEGER,
    "at_local" TEXT,
    "max_tries" INTEGER NOT NULL DEFAULT 3,
    "lease_seconds" INTEGER NOT NULL DEFAULT 300,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "jobs_pkey" PRIMARY KEY ("code"),
    CONSTRAINT "jobs_when_check" CHECK (("every_minutes" IS NULL) <> ("at_local" IS NULL)),
    CONSTRAINT "jobs_at_local_check" CHECK ("at_local" IS NULL OR "at_local" ~ '^[0-2][0-9]:[0-5][0-9]$'),
    CONSTRAINT "jobs_tries_check" CHECK ("max_tries" BETWEEN 1 AND 10),
    CONSTRAINT "jobs_lease_check" CHECK ("lease_seconds" BETWEEN 5 AND 3600)
);

CREATE TABLE "job_runs" (
    "id" TEXT NOT NULL,
    "job_code" TEXT NOT NULL,
    -- The venue it runs for: a branch id, an organisation id, or '*' for the whole system.
    "scope_id" TEXT NOT NULL,
    "org_id" TEXT,
    "branch_id" TEXT,
    "due_at" TIMESTAMP(3) NOT NULL,
    -- The venue's trading day the due time falls in (its cut-off hour).
    "business_day" TEXT,
    "state" "JobRunState" NOT NULL DEFAULT 'DUE',
    "tries" INTEGER NOT NULL DEFAULT 0,
    -- The fencing token: + 1 at every claim; a finish matches only its own.
    "token" INTEGER NOT NULL DEFAULT 0,
    "claimed_by" TEXT,
    "lease_until" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "next_try_at" TIMESTAMP(3),
    "error" TEXT,
    "result" JSONB,
    -- "Run it again": the person who asked (null when the clock planned it).
    "asked_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "job_runs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "job_runs_job_code_fkey" FOREIGN KEY ("job_code") REFERENCES "jobs"("code") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "job_runs_job_code_scope_id_due_at_key" ON "job_runs"("job_code", "scope_id", "due_at");
CREATE INDEX "job_runs_state_due_at_idx" ON "job_runs"("state", "due_at");
CREATE INDEX "job_runs_branch_id_job_code_idx" ON "job_runs"("branch_id", "job_code");

-- Every new table writes its change lines (T16A part 11).
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "jobs" FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "job_runs" FOR EACH ROW EXECUTE FUNCTION t16a_change_line();

-- A job that gave up tells the venue.
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'JOB_GAVE_UP';

-- The jobs (part 2 gives each its handler). Times are the venue's clock.
INSERT INTO "jobs" ("code", "name", "what", "scope", "catch_up", "every_minutes", "at_local", "lease_seconds") VALUES
  ('books.nightly-check', 'The books, added up again', 'Each company: the kept balances against the lines; an alert where they differ (L1 part 5)', 'ORG', 'EACH_DAY', NULL, '02:00', 900),
  ('alerts.climb', 'Alerts nobody answered climb', 'An open alert past its wait is told to the next people up; one that asks for mail is mailed', 'GLOBAL', 'ONCE', 1, NULL, 60),
  ('digests.due', 'Digests that are due', 'Each digest whose time has come is written and put in the outbox', 'GLOBAL', 'ONCE', 5, NULL, 300),
  ('kpi.snapshots', 'Today''s figures kept', 'The KPI snapshot of each branch for its open day', 'BRANCH', 'ONCE', 15, NULL, 300),
  ('payments.waiting', 'Payments that wait', 'A mobile-money payment still unproved after its limit raises an alert', 'BRANCH', 'ONCE', 5, NULL, 120),
  ('outbox.send', 'Messages that wait to leave', 'Each waiting message goes to its sender; three tries, then failed', 'GLOBAL', 'ONCE', 1, NULL, 120),
  ('totals.refresh', 'Kept totals of the open day', 'The daily totals of each branch''s open day, from its lines, and any closed day a late fact changed', 'BRANCH', 'ONCE', 5, NULL, 600),
  ('measures.compare', 'The nightly comparison', 'Each venue, each of the last 35 days: the figure, the sum of its rows, the kept total, and the day-tax', 'BRANCH', 'EACH_DAY', NULL, '02:00', 1800);
