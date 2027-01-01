-- T16B parts 1 to 5: the new rights (rights.ts, "T16B" lines) and their holders among the shipped
-- roles, where no seed runs again; and V3-105, the manager writes in the books. The seed does the
-- same from rights.ts; both leave what is there. A role a venue changed by hand (org_id set) is
-- left as it is: its owner ticks it.
CREATE TEMP TABLE t16b_keys (action TEXT, description TEXT, holders TEXT[]) ON COMMIT DROP;
INSERT INTO t16b_keys VALUES
  ('pos:station:setup', 'Make, change and put away the stations of a branch: name, kind, order, store, late minutes, printers, screens', ARRAY['Owner','Manager']),
  ('pos:station:tonight', 'Close a station tonight and send its tickets to another, open it again, close the kitchen for food, call last orders', ARRAY['Owner','Manager','Supervisor','Head Chef','Head Bartender']),
  ('pos:dish:write', 'Write a dish (name, kitchen name, photo, station, minutes, hours, choices, recipe) or a new version of its recipe', ARRAY['Owner','Manager','Chef','Bartender','Head Chef','Head Bartender']),
  ('pos:dish:look', 'As head chef or head bartender, pass a dish or send it back once with a reason', ARRAY['Owner','Manager','Head Chef','Head Bartender']),
  ('pos:dish:weigh', 'Weigh a dish before its first price, or again: by somebody from the store or the office, never its writer', ARRAY['Owner','Manager','Accountant','Stock Manager','Store Manager']),
  ('pos:dish:rest', 'Rest a dish until a day, put it back on the menu, or retire it', ARRAY['Owner','Manager','Head Chef','Head Bartender']),
  ('pos:dish:accept-cost', 'Let a recipe change on a dish that sells go live, seeing the old cost and the new', ARRAY['Owner','Manager']),
  ('pos:menu:price', 'Price a dish from a business day, for the table, takeaway and each app, each serving and extra; take back a price that has not started', ARRAY['Owner','Manager','Accountant']),
  ('pos:menu:price:tonight', 'Price a dish for one night only', ARRAY['Owner','Manager']),
  ('pos:kds:first', 'Tell a station to cook one ticket first, with a reason', ARRAY['Owner','Manager','Supervisor','Head Chef','Head Bartender']),
  ('pos:bar:bottles', 'Open a bottle or a keg, say how full, finished or broken, and another one poured than was ordered', ARRAY['Owner','Manager','Supervisor','Bartender','Head Bartender']),
  ('pos:crates:write', 'Write the book of crates and empties by brewery: came full, empties in, went back, lost, counted', ARRAY['Owner','Manager','Bartender','Stock Manager','Head Bartender','Store Manager']),
  ('pos:stock:move', 'Send stock straight from one station''s store to another, signed at both ends', ARRAY['Owner','Manager','Chef','Bartender','Stock Manager','Head Chef','Head Bartender','Store Manager']),
  ('pos:delivery:gate', 'Refuse a delivery at the gate with a photo and a reason, or take one nobody ordered with a second name', ARRAY['Owner','Manager','Stock Manager','Store Manager']);

INSERT INTO permissions (id, action, description, created_at, updated_at)
SELECT 't16bp_' || md5(k.action), k.action, k.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM t16b_keys k
 WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.action = k.action);

-- V3-105: the nine book-writing rights the accountant has, for the manager too.
INSERT INTO t16b_keys
SELECT p.action, p.description, ARRAY['Manager']
  FROM permissions p
 WHERE p.action IN ('accounting:accounts:edit', 'accounting:months:lock', 'accounting:months:reopen',
                    'accounting:opening:write', 'accounting:opening:accept', 'accounting:years:write',
                    'pos:accounting:accounts:create', 'pos:accounting:journals:create',
                    'pos:accounting:journals:reverse');

INSERT INTO role_permissions (id, role_id, permission_id, created_at)
SELECT 't16brp_' || md5(r.id || p.id), r.id, p.id, CURRENT_TIMESTAMP
  FROM t16b_keys k
  JOIN permissions p ON p.action = k.action
  JOIN roles r ON r.name = ANY(k.holders) AND r.org_id IS NULL
 WHERE NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
