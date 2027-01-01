-- T19: the new rights (rights.ts, "T19" lines) and their holders among the shipped roles, where
-- no seed runs again. The seed does the same from rights.ts; both leave what is there.
CREATE TEMP TABLE t19_keys (action TEXT, description TEXT, holders TEXT[]) ON COMMIT DROP;
INSERT INTO t19_keys VALUES
  ('pos:perm:person:grant', 'Give or take away an extra right for one person at a branch, with a reason and dates (RS13)', ARRAY['Owner','Manager']),
  ('pos:perm:temporary:grant', 'Give a timed right to someone below (a supervisor: 12 hours at most, to the floor; RS16, RS20)', ARRAY['Owner','Manager','Supervisor']),
  ('pos:perm:stand-in:set', 'Set who stands in for a person who is away, with dates (RS21)', ARRAY['Owner','Manager']),
  ('pos:perm:roles:manage', 'Rename, change, copy or put away the roles the business owns (RS23); never the owner role (RS10)', ARRAY['Owner','Manager']),
  ('pos:perm:roles:assign', 'Give a person a role at a branch with a first and a last day (RS24)', ARRAY['Owner','Manager']),
  ('pos:perm:rights:read', 'Read another person''s rights with where each came from, and the rights log (RS25)', ARRAY['Owner','Manager','Supervisor']),
  ('pos:perm:may:ask', 'Ask "May I?" for oneself: go, ask (who), or no (why)', ARRAY['Owner','Manager','Accountant','Supervisor','Cashier','Waiter','Chef','Bartender','Stock Manager','Procurement','Event Manager','Host','Runner','Head Chef','Head Bartender','Store Manager','Auditor']),
  ('pos:people:stop', 'Stop or let go a person, or end a role: refused at the next press, their tables, asks and till handed to the supervisor (S-36, S-47)', ARRAY['Owner','Manager']),
  ('pos:open-tonight:read', 'The one list of what is open tonight: bills, tills, asks, goods not signed for, orders not sent, people on shift, lone acts', ARRAY['Owner','Manager','Supervisor']),
  ('pos:approvals:act-alone', 'Act alone on an ask nobody answered in 3 minutes, holding a till, up to the evening limit (V3-62); marked and checked later', ARRAY['Owner','Manager','Supervisor']),
  ('pos:approvals:check', 'Check an act done alone (V3-62)', ARRAY['Owner','Manager']),
  ('pos:till:take-over', 'Take over a till: two people count, the old one closes with its own difference, a new one opens (V3-62)', ARRAY['Owner','Manager','Supervisor']),
  ('pos:till:check-count', 'Count a drawer without warning, with a second name (B-TIL-009)', ARRAY['Owner','Manager','Supervisor']),
  ('pos:till:pay-out', 'Pay out of the drawer; above 20,000, and past 60,000 an evening on one name, a second name with PIN (S-12)', ARRAY['Owner','Manager','Supervisor','Cashier']),
  ('pos:till:cash-move', 'The safe, a deposit or change money: always with a second name and PIN (T19 part 6)', ARRAY['Owner','Manager','Supervisor']);

INSERT INTO permissions (id, action, description, created_at, updated_at)
SELECT 't19p_' || md5(k.action), k.action, k.description, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM t19_keys k
 WHERE NOT EXISTS (SELECT 1 FROM permissions p WHERE p.action = k.action);

INSERT INTO role_permissions (id, role_id, permission_id, created_at)
SELECT 't19rp_' || md5(r.id || p.id), r.id, p.id, CURRENT_TIMESTAMP
  FROM t19_keys k
  JOIN permissions p ON p.action = k.action
  JOIN roles r ON r.name = ANY(k.holders) AND r.org_id IS NULL
 WHERE NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
