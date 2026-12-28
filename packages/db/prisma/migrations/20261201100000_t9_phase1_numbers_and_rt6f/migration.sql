-- T9 phase 1 (order numbers) and the RT6 fixes that need the database. Additive only.

-- RT6 R16: one main store per branch. A branch that somehow holds two active MAIN stores keeps
-- the oldest; the others are put away (deactivated, never deleted) before the index is made.
UPDATE "stores" s
   SET "is_active" = false, "updated_at" = now()
 WHERE s."kind" = 'MAIN' AND s."is_active" = true
   AND EXISTS (
     SELECT 1 FROM "stores" o
      WHERE o."branch_id" = s."branch_id" AND o."kind" = 'MAIN' AND o."is_active" = true
        AND (o."created_at", o."id") < (s."created_at", s."id"));
CREATE UNIQUE INDEX "stores_one_main_per_branch"
    ON "stores" ("branch_id") WHERE "kind" = 'MAIN' AND "is_active" = true;

-- RT6 R20: the stock ledger is append only; TRUNCATE is refused like UPDATE and DELETE.
CREATE OR REPLACE FUNCTION "stock_movements_no_truncate"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'stock_movements is append only: TRUNCATE is not allowed';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "stock_movements_no_truncate"
    BEFORE TRUNCATE ON "stock_movements"
    FOR EACH STATEMENT EXECUTE FUNCTION "stock_movements_no_truncate"();
