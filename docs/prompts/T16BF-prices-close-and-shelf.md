# T16BF: prices, the close and the shelf, put right (server)

MODEL: Opus. Size: 2 to 3 normal prompts, one session.
SKILLS: `build-start`, `data-money`, `slow-qa`, `pipeline`. Load them before you open any code (rule 8).

Read `LONG-RUN-RULES.md` and `LOCAL-RUN.md` first (they are in your folder, `docs/prompts/`). They bind you.

## Defaults

- Folder `~/Code/nimbus-t16bf`, branch `t16bf/repairs`, cut from `rebuild/main` after T16B and S0 were merged.
- Ports: API 5600, web 4500. Databases: `nimbus_event_t16bf_…`, throwaway and local only, dropped at the end. Redis: none.
- Checks through `loadmaster`. Work to the end without asking: where this prompt is silent, take the smallest choice that can be undone and write it under "Decisions taken".
- **Beside you:** S0F, which owns `apps/web/**`. Every answer that a screen reads today keeps its fields and their meaning; what is new stands beside them.
- You own `apps/api/**`, `packages/**`, `docs/MODULES.md` and your own files in `reports/**`.
- You never touch any existing migration (new ones only), `apps/web/**` (not even a test), `docs/direction/v3/**`, `docs/prompts/**`, `design/**`. No new package.

## Who rules

1. Moses. Only he merges, deploys, pushes to `rebuild/main` or `main`, gives a role a right, or sends anything to a real person. Never the shared Neon database, never a `.env*` file, never a person's PIN.
2. Then this prompt, then the newest rulings in `13_WHOLE_APPLICATION.md`, then the older ones. Where the code and a document differ, the code says what is; write the difference down.

## Ship policy

Commit after every part. Push only `t16bf/repairs`, and only when `pnpm verify` is green on that commit. You never merge and you never deploy.

**Before anything else:** `test -f reports/T16B_REPORT.md`, `test -f reports/S0_REPORT.md`, and a green `loadmaster run api-e2e` on your own fresh database.

## Why

- T16B is good work and it is merged. The planner then ran it: eight faults were shown on a running server, and two older ones came to light on a small computer. No real venue uses it yet, so this is the cheap moment.
- L2 comes next and makes sales, stock and tills write themselves into the books. The books would copy every one of these faults.

The real case, your first end-to-end test, with the test clock. Irene sets Goat pilau at 25,000 from Sunday and 22,000 to take away; Esther sells it on Saturday only at 15,000. Nobody closes Saturday. On Sunday at 13:00 it costs 25,000 at the table and 22,000 to take away. Esther tries 60,000 on the old item page: it stays at 25,000 and waits for Naomi. Bacon runs out: the burger still sells, without bacon as an extra. The brewery's delivery is pressed three times and stands once. Forty sales are on their way when Esther closes, on a server with five database connections, and the day closes.

## Read

`docs/direction/v3/GAPS.md`, "Found by reading and running T16B" (G9-37 to G9-49 and G9-55), G8-18 and G9-36. `13_WHOLE_APPLICATION.md`: V3-108 to V3-115. `reports/T16B_REPORT.md` and `reports/T16B_CONNECTIONS.md`.

## Parts

Each repair is seen red first, as a test.

**1. Prices.**
- a. **A price stays in its own house** (G9-37). `POST /dishes/:id/prices` takes an `optionId` of another branch, or of another company, and changes its price. Every id in a body belongs to the dish, the branch and the company of the caller, or the answer is 404. Go through every route T16B added with the same question, and write down the list.
- b. **One door for a price** (V3-114, G9-39). `PATCH /menu/items/:id`, its servings, its choices and `POST /menu/items` change a price with no history and no owner. They call the same function as `POST /dishes/:id/prices`. A rise that waits answers 200 with the item at the price it has now and, beside it, `priceWaits: { price, from, waitsFor: 'OWNER' }`, otherwise `priceWaits: null`. S0F shows that field: do not change its name.
- c. **The 20 % cannot be walked up in steps** (V3-115, G9-40). Five raises in one day took a dish from 20,000 to 39,900 with no owner. Measure against the last price the owner said yes to, or else the price of 30 days ago.
- d. **A price, a one-night price and a rest go by the date** (V3-113, G9-41, G9-42). They start and end with the business day named, also when nobody closed the night before. A one-night price on a serving, a choice, or a dish with no earlier price row ends like any other. Give servings and choices their first price row in a new migration.
- e. **Takeaway and app prices are used** (G9-43): set at 25,000, the line said 20,000.
- f. An older approved price never replaces a newer one, and answering or taking back a price happens once (G9-47). A cost with one ingredient unknown says "at least", never "known" (G9-48).

**2. The day closes, and a big order goes out.**
- a. **The day can always close** (G9-38). `closeCore` holds the day's lock, then `MeasuresService.values` asks for the closing hour outside the transaction (`endsHour`, `this.prisma`). When sales that wait for the lock hold every connection, the close waits for a connection that never comes: after 10 seconds it answers 500 and the day stays open. Shown with 5 and with 9 connections; gone with 30, which is why a Mac with many cores never shows it. Everything asked inside a transaction goes through that transaction. Look for the same mistake in every transaction that takes a lock, and run the 1,000-writes test with `connection_limit=5`.
- b. **A big order goes out fast on a small computer** (G9-55). Eight lines that share three ingredients took 2.7 to 4.1 seconds on a busy machine with 4 cores, and the limit is 5. Count the questions one send asks, and ask them together. A send of 20 tracked lines asks no more than twice what a send of 2 asks.
- c. A late close of Saturday does not open the kitchen that Sunday closed (G9-46).

**3. The shelf.**
- a. **One delivery is one delivery** (G9-44). Three presses with the same `draftId` made three; stock stood at 18,000 for 6,000. One wins, the others get its answer.
- b. Bottles, crates, another bottle poured, goods nobody ordered (G9-49): the state is read inside the transaction; a broken bottle above 50,000 takes two names; crates never go under zero; the line named is a line of this house.

**4. What is finished.** **Finished bacon does not finish the burger** (G9-45). An ingredient that is only in a choice puts out that choice. A ticket with nothing left on it leaves the board. Every dish put out or back writes its row in the availability log, so the waiters' screens hear it.

**5. What the books will start from.** **A first day accepted wrong has a way back** (G8-18): two people, before anything else has posted; afterwards, only by turning it back. **The accepted count is the count** (G9-36): the drawer, the day's report and the books read the same figure.

## Not in it

Goods groups and anything that posts to the books (L2). Any screen. New features.

## Done when

1. The real case is one end-to-end test, three runs in a row.
2. Each repair was seen red first; the report shows before and after. For 1a: the list of every route that was asked, with what it answered to a foreign id.
3. 1,000 writes while the day closes, with `connection_limit=5`: the day closes, and no answer is 500.
4. A send of 20 tracked lines stays under 1 second with two others at work (say on what machine).
5. New migrations on an empty database and on a copy of the demo venue made before this run; nothing lost.
6. The API suite in both orders 0 failed; the browser run 137 of 137 with `apps/web` untouched, except D30 and D31, which S0F mends; `pnpm verify` and `verify:web` green.

## Report

`reports/T16BF_REPORT.md`: every line of "Done when" with its proof, the decisions taken, the commit to go back to, and the five places a second reader should attack first. Then print this block, ten lines at most, and STOP:

```
Verdict: …
Go back to: …
Attack first: …
You need to: …
PROMPT T16BF
RESULT done | partly | stopped
TESTS pass | fail
QUESTION none | …
```
