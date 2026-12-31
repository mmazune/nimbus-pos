# T17 Done-when 10: the new migrations on an empty database and on the demo copy (2026-12-31T09:17Z)

## nimbus_event_t17_empty
```
20261231100000_t17_part0_books_waits|t|t
20261231100100_t17_part0_declined|t|t
20261231110000_t17_part1_the_clock|t|t
20261231120000_t17_part3_outbox|t|t
20261231120100_t17_part3_never_sent|t|t
20261231120200_t17_change_lines|t|t
20261231130000_t17_part3_address_change|t|t
20261231140000_t17_register|t|t
20261231150000_t17_trail_view|t|t
20261231160000_t17_change_log_at|t|t
20261231170000_t17_audit_entity|t|t
all migrations: 100, unfinished: 0
indexes: audit_logs_entity_id_idx, change_log_at_idx
```

## nimbus_event_t17_democopy
```
20261231100000_t17_part0_books_waits|t|t
20261231100100_t17_part0_declined|t|t
20261231110000_t17_part1_the_clock|t|t
20261231120000_t17_part3_outbox|t|t
20261231120100_t17_part3_never_sent|t|t
20261231120200_t17_change_lines|t|t
20261231130000_t17_part3_address_change|t|t
20261231140000_t17_register|t|t
20261231150000_t17_trail_view|t|t
20261231160000_t17_change_log_at|t|t
20261231170000_t17_audit_entity|t|t
all migrations: 100, unfinished: 0
indexes: audit_logs_entity_id_idx, change_log_at_idx
```

Loadmaster runs: db-migrate-deploy #24662 (empty, exit 0), #24663 (demo copy, exit 0).
