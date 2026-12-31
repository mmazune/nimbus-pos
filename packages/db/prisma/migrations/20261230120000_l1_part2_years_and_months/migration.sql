-- L1 part 2: years and months. A year of the company's own (July to June unless it says
-- otherwise), twelve months that cannot overlap (G-6). The entry's date decides its month (G-3,
-- part 3); nobody names it. A month is open or locked; it is opened again by two different
-- people, and the reason stays (period_events, append-only).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "PeriodEventKind" AS ENUM ('OPENED', 'LOCKED', 'REOPEN_ASKED', 'REOPENED');

CREATE TABLE "fiscal_years" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "legal_entity_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "status" "FiscalPeriodStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fiscal_years_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "fiscal_years_days" CHECK ("starts_on" < "ends_on")
);
CREATE UNIQUE INDEX "fiscal_years_legal_entity_id_starts_on_key" ON "fiscal_years"("legal_entity_id", "starts_on");
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id")
  REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Years of one company do not overlap either.
ALTER TABLE "fiscal_years" ADD CONSTRAINT "fiscal_years_no_overlap"
  EXCLUDE USING gist ("legal_entity_id" WITH =, daterange("starts_on", "ends_on", '[]') WITH &&);

ALTER TABLE "fiscal_periods" ADD COLUMN "legal_entity_id" TEXT,
  ADD COLUMN "year_id" TEXT,
  ADD COLUMN "number" INTEGER,
  ADD COLUMN "starts_on" DATE,
  ADD COLUMN "ends_on" DATE;
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id")
  REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_year_id_fkey" FOREIGN KEY ("year_id")
  REFERENCES "fiscal_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "fiscal_periods_year_id_number_key" ON "fiscal_periods"("year_id", "number");
CREATE INDEX "fiscal_periods_legal_entity_id_starts_on_idx" ON "fiscal_periods"("legal_entity_id", "starts_on");
-- A month of a company has all of it: its year, its number and its two days.
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_company_month_whole" CHECK (
  "legal_entity_id" IS NULL
  OR ("year_id" IS NOT NULL AND "number" BETWEEN 1 AND 12 AND "starts_on" IS NOT NULL AND "ends_on" IS NOT NULL
      AND "starts_on" <= "ends_on"));
-- G-6: the months of one company never overlap.
ALTER TABLE "fiscal_periods" ADD CONSTRAINT "fiscal_periods_g6_no_overlap"
  EXCLUDE USING gist ("legal_entity_id" WITH =, daterange("starts_on", "ends_on", '[]') WITH &&)
  WHERE ("legal_entity_id" IS NOT NULL);

CREATE TABLE "period_events" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "period_id" TEXT NOT NULL,
    "kind" "PeriodEventKind" NOT NULL,
    "reason" TEXT,
    "by_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "answers_id" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "period_events_pkey" PRIMARY KEY ("id"),
    -- G-10: the one who asks is never the one who says yes.
    CONSTRAINT "period_events_g10_two_people" CHECK ("approved_by_id" IS NULL OR "approved_by_id" <> "by_id"),
    -- Reopening needs a reason and a second person.
    CONSTRAINT "period_events_reopen_whole" CHECK (
      "kind" NOT IN ('REOPEN_ASKED', 'REOPENED') OR length(btrim(coalesce("reason", ''))) > 0),
    CONSTRAINT "period_events_reopened_by_two" CHECK ("kind" <> 'REOPENED' OR ("approved_by_id" IS NOT NULL AND "answers_id" IS NOT NULL))
);
CREATE INDEX "period_events_period_id_at_idx" ON "period_events"("period_id", "at");
CREATE UNIQUE INDEX "period_events_answers_id_key" ON "period_events"("answers_id");
ALTER TABLE "period_events" ADD CONSTRAINT "period_events_period_id_fkey" FOREIGN KEY ("period_id")
  REFERENCES "fiscal_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "period_events" ADD CONSTRAINT "period_events_answers_id_fkey" FOREIGN KEY ("answers_id")
  REFERENCES "period_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- G-2 for period_events: what happened to a month is never changed or removed.
CREATE OR REPLACE FUNCTION l1_period_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'G-2: period_events is append-only; what happened to a month is never changed or removed'
    USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER period_events_g2_append_only BEFORE UPDATE OR DELETE ON "period_events"
  FOR EACH ROW EXECUTE FUNCTION l1_period_events_append_only();
CREATE TRIGGER period_events_g2_no_truncate BEFORE TRUNCATE ON "period_events"
  FOR EACH STATEMENT EXECUTE FUNCTION l1_period_events_append_only();

-- The change log, as on every table.
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "fiscal_years"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "fiscal_years"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "period_events"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line();
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "period_events"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();

-- ── The year that holds a day, with its twelve months, made if it is missing ──
-- Ids are made from the company and the first day, so two writers making the same year at the
-- same moment make one (the second waits, then finds it). Returns the year's id.
CREATE OR REPLACE FUNCTION l1_year_for(p_le TEXT, p_day DATE) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_org TEXT;
  v_m INTEGER;
  v_start DATE;
  v_end DATE;
  v_id TEXT;
  v_name TEXT;
  i INTEGER;
  ms DATE;
BEGIN
  SELECT org_id, year_starts_month INTO v_org, v_m FROM legal_entities WHERE id = p_le;
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'L1: no company %', p_le;
  END IF;
  IF v_m IS NULL OR v_m < 1 OR v_m > 12 THEN
    v_m := 7;
  END IF;
  v_start := make_date(extract(year FROM p_day)::int - CASE WHEN extract(month FROM p_day)::int < v_m THEN 1 ELSE 0 END, v_m, 1);
  v_end := (v_start + interval '1 year' - interval '1 day')::date;
  SELECT id INTO v_id FROM fiscal_years WHERE legal_entity_id = p_le AND starts_on <= p_day AND ends_on >= p_day;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;
  v_id := 'fy' || substr(md5(p_le || v_start::text), 1, 23);
  v_name := CASE WHEN v_m = 1 THEN extract(year FROM v_start)::text
                 ELSE extract(year FROM v_start)::text || '-' || lpad((extract(year FROM v_end)::int % 100)::text, 2, '0') END;
  INSERT INTO fiscal_years (id, org_id, legal_entity_id, name, starts_on, ends_on)
  VALUES (v_id, v_org, p_le, v_name, v_start, v_end)
  ON CONFLICT DO NOTHING;
  -- A year made by another writer at the same moment, or one that starts on another day.
  SELECT id INTO v_id FROM fiscal_years WHERE legal_entity_id = p_le AND starts_on <= p_day AND ends_on >= p_day;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'L1: no year of company % holds %', p_le, p_day;
  END IF;
  FOR i IN 1..12 LOOP
    ms := (v_start + make_interval(months => i - 1))::date;
    INSERT INTO fiscal_periods (id, org_id, name, starts_at, ends_at, status, opened_at, legal_entity_id, year_id,
                                number, starts_on, ends_on, updated_at)
    VALUES ('fp' || substr(md5(v_id || i::text), 1, 23), v_org, to_char(ms, 'FMMonth YYYY'),
            ms::timestamp - interval '3 hours',
            (ms + interval '1 month')::timestamp - interval '3 hours' - interval '1 second',
            'OPEN', CURRENT_TIMESTAMP, p_le, v_id, i, ms, (ms + interval '1 month' - interval '1 day')::date,
            CURRENT_TIMESTAMP)
    ON CONFLICT DO NOTHING;
  END LOOP;
  RETURN v_id;
END $$;

-- The month of a company that holds a day (made with its year when missing).
CREATE OR REPLACE FUNCTION l1_month_for(p_le TEXT, p_day DATE) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  v_id TEXT;
BEGIN
  SELECT id INTO v_id FROM fiscal_periods WHERE legal_entity_id = p_le AND starts_on <= p_day AND ends_on >= p_day;
  IF v_id IS NULL THEN
    PERFORM l1_year_for(p_le, p_day);
    SELECT id INTO v_id FROM fiscal_periods WHERE legal_entity_id = p_le AND starts_on <= p_day AND ends_on >= p_day;
  END IF;
  RETURN v_id;
END $$;
