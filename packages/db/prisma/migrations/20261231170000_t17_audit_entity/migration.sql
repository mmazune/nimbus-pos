-- T17 part 4: a whole bill voided after sending is dated by its ORDER_VOIDED trail line, and a
-- record's own trail is read by its id.
CREATE INDEX "audit_logs_entity_id_idx" ON "audit_logs" ("entity_id");
