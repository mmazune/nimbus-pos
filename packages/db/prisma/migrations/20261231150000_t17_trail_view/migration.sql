-- T17 part 8: the one trail names the machine (address and device) and the reason as well.
-- CREATE OR REPLACE VIEW may add columns only at the end, so the view is made again.
DROP VIEW IF EXISTS "the_trail";
CREATE VIEW "the_trail" AS
  SELECT 'audit'::text AS source, a.id, a.org_id, a.branch_id, a.created_at AS at,
         a.actor_user_id AS person_id, a.action AS kind, a.entity_type AS record_type,
         a.entity_id AS record_id, a.metadata::jsonb AS detail,
         a.ip_address AS address, a.user_agent AS device,
         COALESCE(a.metadata::jsonb ->> 'reason', a.metadata::jsonb ->> 'why', a.metadata::jsonb ->> 'note') AS why
    FROM audit_logs a
  UNION ALL
  SELECT 'change'::text AS source, c.id::text, c.org_id, c.branch_id, c.at,
         NULL::text AS person_id, ('CHANGE_' || c.op)::text AS kind, c.record_type,
         c.record_id, jsonb_build_object('columns', c.columns, 'tx', c.tx_id) AS detail,
         NULL::text AS address, NULL::text AS device, NULL::text AS why
    FROM change_log c;
