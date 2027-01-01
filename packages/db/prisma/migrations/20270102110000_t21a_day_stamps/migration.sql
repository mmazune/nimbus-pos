-- T21A part 2 (D28): every fact these seven tables keep stands on the day the house is in, whoever
-- writes it: the API's services (there are many writers of stock movements), a job, or raw SQL.
-- A row written without a day takes its till's day (a cash movement or a count belongs to the
-- drawer's day), or else the branch's newest day that is not closed (OPEN or CLOSING), which is
-- what dayHere answers for an act that opens nothing. Before any day exists (a venue's first
-- minutes, rows from before T21A) it stays NULL and readers keep their time window.
-- A row that already carries a day keeps it (a late entry, a back-dated count).

CREATE OR REPLACE FUNCTION t21a_stamp_day() RETURNS trigger AS $$
DECLARE
  d TEXT;
BEGIN
  IF NEW."business_day" IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME IN ('cash_movements', 'money_counts') THEN
    EXECUTE 'SELECT s."business_day" FROM "till_sessions" s WHERE s."id" = $1'
      INTO d USING NEW."till_session_id";
  END IF;
  IF d IS NULL THEN
    SELECT bd."day" INTO d FROM "business_days" bd
     WHERE bd."branch_id" = NEW."branch_id" AND bd."status" IN ('OPEN', 'CLOSING')
     ORDER BY bd."day" DESC LIMIT 1;
  END IF;
  NEW."business_day" := d;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "cash_movements_stamp_day" BEFORE INSERT ON "cash_movements"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "money_counts_stamp_day" BEFORE INSERT ON "money_counts"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "attendance_records_stamp_day" BEFORE INSERT ON "attendance_records"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "stock_movements_stamp_day" BEFORE INSERT ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "stock_counts_stamp_day" BEFORE INSERT ON "stock_counts"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "stock_adjustments_stamp_day" BEFORE INSERT ON "stock_adjustments"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "deliveries_stamp_day" BEFORE INSERT ON "deliveries"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();

-- The rows of days already closed get their day from their moment, as the close left them: a row
-- inside a closed day's window (its opened_at to its closed_at) stands on that day.
UPDATE "cash_movements" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "money_counts" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "attendance_records" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "stock_movements" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "stock_counts" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "stock_adjustments" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
UPDATE "deliveries" x SET "business_day" = bd."day" FROM "business_days" bd
 WHERE x."business_day" IS NULL AND bd."branch_id" = x."branch_id" AND bd."opened_at" IS NOT NULL
   AND bd."closed_at" IS NOT NULL AND x."created_at" >= bd."opened_at" AND x."created_at" < bd."closed_at";
