# T16B Done-when 9: the whole API e2e suite, both orders, each on a fresh database (migrated and seeded first)

## Order 1: loadmaster api-e2e (the T4 sequencer), nimbus_event_t16b_o1, on 1ac73788 (API code the same as HEAD)
```
CREATE DATABASE
db-migrate-deploy: exit 0
db-seed: exit 0
group 1 (test/[a-l]): exit 0; Tests:       8 skipped, 865 passed, 873 total
group 2 (test/[m-su-z]): exit 0; Tests:       545 passed, 545 total
group 3 (test/t1): exit 0; Tests:       4 skipped, 312 passed, 316 total
group 4 (test/t[2-9]): exit 0; Tests:       175 passed, 175 total
group 5 (test/te): exit 0; Tests:       13 passed, 13 total
```

## Order 2: loadmaster api-e2e-jest-order, nimbus_event_t16b_o2, on 90c27f81 (API code the same as HEAD)
```
CREATE DATABASE
db-migrate-deploy: exit 0
db-seed: exit 0
group 1 (test/[a-l]): exit 0; Tests:       8 skipped, 865 passed, 873 total
group 2 (test/[m-su-z]): exit 0; Tests:       545 passed, 545 total
group 3 (test/t1): exit 0; Tests:       4 skipped, 312 passed, 316 total
group 4 (test/t[2-9]): exit 0; Tests:       175 passed, 175 total
group 5 (test/te): exit 0; Tests:       13 passed, 13 total
```

Each order: 1910 passed, 12 skipped, 0 failed (1922 tests in 161 files). A fresh database each, because some older suites (l1-door's merge of account 6330) change the seed company for good and cannot run twice on one database.
