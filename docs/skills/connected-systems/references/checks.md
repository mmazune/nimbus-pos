# Connected systems: the automated checks

Each check is shown red on its planted fault, then green, then added to `verify`. The names are proposals; keep the project's own where they exist.

| Check | Fails when | Plant this fault to see it red |
|---|---|---|
| `check:way-out` | a page has no outbound link | a page that renders text only |
| `check:way-back` | a link has no way back: A shows B and B does not show A | remove one side of a pair in the link registry |
| `check:model-read` | a model is written and no screen, report or alert reads it | a new table with a create and no read |
| `check:model-counted` | a model is written but appears in no report, total or export and has no fence row | a new money table left out of every figure |
| `check:keys-enforced` | a permission key that no route or action checks | a new key in the registry with no caller |
| `check:routes-keyed` | a route or action that checks no key | a new action with no guard |
| `check:notice-home` | a notification type that no screen shows, or with no row in the matrix | a new notification kind sent and not listed |
| `check:state-exit` | a status with no transition out that is not a named end | a new enum value nothing moves on from |
| `check:one-figure` | two functions compute one figure, or a sum is written outside the figures module | a second "sales today" inside a page |
| `check:registries` | a record type is missing from search, audit, export or every dashboard, with no fence row | a new model added to none of them |
| `check:fences` | a read of a fenced table without its filter | a list query with the training filter removed |
| `check:jobs-visible` | a scheduled job has no state row, no retry, or throws its output away | a new timer job with no status write |
| `check:no-delete` | a delete or an in-place edit of a posted record outside the allow-list | a delete call in a money module |
| `test:tie-out` | two reports disagree on the same day | a second definition of net sales |
| `test:shows-on` | after an action, a place in its "Shows on" list did not change | remove one refresh after a payment |
| `check:self-contained` | something handed over points at a file, a picture or an address that was not handed over with it | one picture linked and not sent |
| `check:no-dead-control` | a button, row or link that changes nothing when pressed | a list row with its handler removed |

Each server action ends with a "Shows on:" comment that lists the screens, totals, alerts and reports it feeds. `test:shows-on` reads that list.


**Working examples of three of them** are in the `dashboard-craft` skill, in `kit/check.js`: `check:no-dead-control` (presses every control), `check:self-contained` (fails on any outside request), and a small `test:shows-on` ("what one act changes").
