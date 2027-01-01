-- T19 0d: job_runs, day_totals and day_total_builds leave no change_log line. They stand on one
-- named list with the reason (packages/db/prisma/record-owners.mjs, NO_CHANGE_LINE); the
-- coverage check refuses any other table without the trigger.
DROP TRIGGER IF EXISTS t16a_change_line ON "job_runs";
DROP TRIGGER IF EXISTS t16a_change_truncate ON "job_runs";
DROP TRIGGER IF EXISTS t16a_change_line ON "day_totals";
DROP TRIGGER IF EXISTS t16a_change_truncate ON "day_totals";
DROP TRIGGER IF EXISTS t16a_change_line ON "day_total_builds";
DROP TRIGGER IF EXISTS t16a_change_truncate ON "day_total_builds";
