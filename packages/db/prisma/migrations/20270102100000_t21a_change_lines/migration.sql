-- T21A: change-log lines (T16A) on every table T21A adds, as every table has them (L1 part 0).
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "confirmations"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "confirmations"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "day_report_versions"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "day_report_versions"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "day_signatures"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "day_signatures"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "follow_ups"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "follow_ups"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "handed_in"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "handed_in"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "handed_in_events"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "handed_in_events"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "house_reads"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "house_reads"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "past_day_entries"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "past_day_entries"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "person_pins"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "person_pins"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
