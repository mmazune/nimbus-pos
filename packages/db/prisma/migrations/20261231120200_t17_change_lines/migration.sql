-- T17: the change log covers the new tables whole (L1 part 0, try 3): a TRUNCATE writes one line,
-- and a job's line names its record by its code (the table has no id column).
DROP TRIGGER t16a_change_line ON "jobs";
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "jobs"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line('code');

CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "jobs"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "job_runs"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "outbox_messages"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
