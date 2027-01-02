-- T16B: every table T16B adds writes one line in the change log for each write (T16A rule, L1
-- part 0 check). The fourteen tables of 20270103100000_t16b_menu_and_stock, each keyed by "id".
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'stations', 'station_events', 'dish_state_moves', 'recipe_versions', 'recipe_version_lines',
    'recipe_weighings', 'menu_item_prices', 'station_questions', 'crate_kinds', 'crate_moves',
    'open_bottles', 'bottle_substitutions', 'stock_transfers', 'gate_refusals'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION t16a_change_line()', t);
    EXECUTE format(
      'CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON %I '
      'FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line()', t);
  END LOOP;
END $$;
