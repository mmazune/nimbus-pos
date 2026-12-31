-- T19 0e (RS5, V3-100): the owner holds every right again, the books' writing keys included.
-- The seed gives them too (rights.ts says 'Ow Ac'); this gives them where no seed runs again.
INSERT INTO role_permissions (id, role_id, permission_id, created_at)
SELECT 't19rp_' || md5(r.id || p.id), r.id, p.id, CURRENT_TIMESTAMP
  FROM roles r JOIN permissions p ON p.action IN (
       'accounting:accounts:edit', 'accounting:months:lock', 'accounting:opening:write',
       'accounting:years:write', 'pos:accounting:accounts:create',
       'pos:accounting:journals:create', 'pos:accounting:journals:reverse',
       'hms:read:*', 'pos:feedback:public:token:read')
 WHERE r.name = 'Owner'
   AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.id AND x.permission_id = p.id);
