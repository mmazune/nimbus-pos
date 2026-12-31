Skills loaded first: build-start, data-money, slow-qa, pipeline. Read as files: docs/skills/connected-systems/SKILL.md, docs/skills/anticipate-gaps/SKILL.md. Not listed here: none missing.

# T19 progress

Model: Opus 5.5 (claude-opus-5-5). Branch `t19/rights` from `708e0bdd`.

| Item | State | Proof |
|---|---|---|
| Preflight | T17 report present; demo copy `nimbus_event_t19_democopy` loaded at `708e0bdd`; baseline e2e run from a checkout of the base commit | `proof/T19/baseline_e2e.txt` |
| Part 0 a–e | red at base (9 of 9 failed, each for its own reason), green on T19 (9 of 9) | `proof/T19/part0_red.txt`, `part0_green.txt`, `part0a_saturdays_{red,green}.json` |
| Records for parts 1–6 | schema and migrations written (roles a business owns, roles with dates, extras and removals, stand-ins, limits used, drawer counts, the rights log) | migrations `20270101*` |
| Part 0: T17's five places attacked | next | |
| Parts 1–9 | next | |

## Decisions taken

T19-D1 to T19-D6 are in `reports/T19_READ_BACK.md`. Since then:

- **T19-D2, revised.** A business's own version of a shipped role is made when the business first changes it (rename, change, put away), not by the migration for every business. `roles.replaces_id` names the shipped role it stands for: whoever holds the shipped role in that business holds its version. A copy made as a new role carries `made_from_id`. So no existing user_role or membership is repointed, and a business that changes nothing reads the shipped roles as before.
- **T19-D7.** The five places to attack first are T17's: the register's sources, the kept totals, the clock, the outbox, and the account doors with the trail fence.
- **T19-D8.** A role with no organisation counts only at a branch where the person's membership is ACTIVE (the branch guard already refuses a branch without one). The migration stamps each such row with its organisation from the person's memberships, adds a row for each further organisation, and leaves the rest, which count nowhere; the migration's notice gives the three counts.
- **T19-D9.** 0a: "open" means no CLOSED `business_days` row for the bill's branch and day. While open, a bill not CLOSED, not VOIDED and not merged counts by its sent, unvoided lines (BILL by their sum, not its total). Every source row carries `paid`; a summed answer carries `notPaidYet`. `tax.day` is paid-only (as `GET /money/day-tax`), read from rows on every day.
- **T19-D10.** 0b: a bill voided after it was paid stays sold on its own day (LINE and BILL count it, and day-tax's sold); its money back is a refund on the day it was handed back, shared over its lines with their tax. Before, the register took it off twice (the bill left the sales and the refund came off too): seen red in `part0_red.txt`.
- **T19-D11.** The backfill shares each line-less refund by its lines' value without first taking off earlier refunds on the same bill (the API does take them off). The function `t19_share_lineless_refunds()` stays, so a test proves it. On the demo copy there were 0 refunds, so 0 were filled in.
- **T19-D12.** 0c: the beat passes its wall-clock start to the handler (`JobCtx.wallAtNow`); a claim and an outbox lock use beat time + wall time spent so far.
- **T19-D13.** 0e: the owner's books writes are marked by one interceptor over every route whose key is a books writing key (`OWNER_ACTED_ALONE` on the trail, `ownerActedAlone: true` on the answer) when the writer holds the owner's role and not the accountant's.
- **T19-D14.** Found on the way: T17's four records (DayFlag, DayTotal, DayTotalBuild, MeasureCheck) had no line in `record-owners.mjs`; `check-owners.mjs` is not in `verify`, so nothing caught it. Added.

## Left out, and why

(filled as the run goes)
