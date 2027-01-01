-- T19 0b (V3-49): money handed back with no dish named is shared over the bill's lines by value,
-- each share with the tax that line kept. The API now writes the shares; this fills in the
-- refunds made before with none, and says how many.
--
-- The share of line i of a bill whose lines (not voided) hold payable p_i, total P, for a refund
-- of amount A <= P: floor(A * p_i / P) for every line but the last, the last takes the rest.
-- Its tax: the line's whole tax when the share is its whole payable, else round(tax * share / p).
-- A refund larger than its lines (never seen; a tip) puts what is over on the last line, no tax.
-- A bill with no lines keeps its refund with none. Earlier refunds on the same bill are not
-- subtracted from the lines first (T19-D11): the API does, the backfill shares each by value.

CREATE OR REPLACE FUNCTION t19_share_lineless_refunds() RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  n integer;
BEGIN
  WITH todo AS (
    SELECT r.id AS refund_id, r.order_id, r.amount
      FROM refunds r
     WHERE NOT EXISTS (SELECT 1 FROM refund_lines l WHERE l.refund_id = r.id)
       AND EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = r.order_id AND i.voided_at IS NULL
                     AND COALESCE(i.payable, i.subtotal) > 0)
  ), lines AS (
    SELECT t.refund_id, t.amount, i.id AS item_id, COALESCE(i.payable, i.subtotal) AS p,
           COALESCE(i.tax_amount, 0) AS tax, i.tax_rate_pct, i.tax_treatment,
           sum(COALESCE(i.payable, i.subtotal)) OVER (PARTITION BY t.refund_id) AS total,
           row_number() OVER (PARTITION BY t.refund_id ORDER BY i.created_at DESC, i.id DESC) AS from_last
      FROM todo t JOIN order_items i ON i.order_id = t.order_id
     WHERE i.voided_at IS NULL AND COALESCE(i.payable, i.subtotal) > 0
  ), firsts AS (
    SELECT l.*, CASE WHEN l.amount >= l.total THEN l.p ELSE floor(l.amount * l.p / l.total) END AS s
      FROM lines l
  ), shares AS (
    SELECT f.*,
           CASE WHEN f.from_last = 1
                THEN f.amount - COALESCE(sum(f.s) FILTER (WHERE f.from_last > 1) OVER (PARTITION BY f.refund_id), 0)
                ELSE f.s END AS share
      FROM firsts f
  ), ins AS (
    INSERT INTO refund_lines (id, refund_id, order_item_id, quantity, amount, tax, tax_rate_pct, tax_treatment, created_at)
    SELECT 't19rl_' || md5(s.refund_id || s.item_id), s.refund_id, s.item_id, 0, s.share,
           CASE WHEN s.share >= s.p THEN s.tax
                WHEN s.p > 0 THEN round(s.tax * LEAST(s.share, s.p) / s.p, 0)
                ELSE 0 END,
           s.tax_rate_pct, s.tax_treatment, CURRENT_TIMESTAMP
      FROM shares s WHERE s.share > 0
    RETURNING refund_id
  )
  SELECT count(DISTINCT refund_id) INTO n FROM ins;
  RETURN n;
END $$;

DO $$
DECLARE
  n integer;
  left_alone integer;
BEGIN
  n := t19_share_lineless_refunds();
  SELECT count(*) INTO left_alone FROM refunds r
   WHERE NOT EXISTS (SELECT 1 FROM refund_lines l WHERE l.refund_id = r.id);
  RAISE NOTICE 'T19 0b: % refunds with no lines were shared over their bills'' lines; % left with none (their bill has no line)', n, left_alone;
END $$;
