---
name: connected-systems
description: Proves that every part of a system is joined to every other part, so each record shows somewhere, is counted, tells someone, can be corrected and has a way out. Load when designing or reviewing any feature, module, integration or dashboard, before a build prompt is written and before a feature is called done, and when Moses says "interconnect", "no walls", "no dead ends" or "it should show somewhere".
---

# Connected systems

Moses, 26 Dec 2026: "how a full system should be connected. Well networked. Things don't disappear. There are no walls... if a feature is logged, it has to reflect in a dashboard or it has to appear somewhere; if I need those statistics, those statistics are important... Connect everything to each other." And on 25 Nov 2026: "I don't want dead ends."

**The one idea: nothing recorded may end where it was entered.** Every record shows somewhere, is counted somewhere, tells someone, can be corrected and has a way out. A record that misses one of these has hit a wall.

- A **wall** is a break nobody chose. One module writes a record; another module, a dashboard or a person should see it and does not.
- A **fence** is a separation somebody chose: training data kept out of real lists, one branch kept from another. A fence is written down with its reason, who decided it and a test that fails when it leaks. Anything kept apart with no such row is a wall.

**When to run it.** His rule: "every time you are working on a project and it's new… it always goes first through all those skills." So: on a new project before the first build prompt; on every feature, module, integration and dashboard before its prompt is written; again before it is called done; and at every review. A new project runs `anticipate-gaps`, this skill and, where numbers reach a screen, `dashboard-craft` before its first build prompt is written. Research and reviews done with these skills run on the strongest model available, and each report names the model it ran on.

**Beside the other house skills.** `anticipate-gaps` finds the situations nobody listed. `moses-build-standards` ties each control on a screen to a handler (its wiring table) and holds the rules for money, audit and the outbox. This skill proves that what exists is joined up: each record to every screen, total, person and module it belongs to. Where one of their steps applies, this skill names it and does not repeat it.

## Scope: how much to do

- **A one-line ask** ("check this module is connected") means steps 1, 2, 5 and 6 for that module's record types, three traced actions, and the score line, with what was left out.
- **A system with more than about 40 record types.** Do the critical records first (anything that holds money, stock, rights or a legal duty), then the rest module by module. In the first pass score every critical type and a named sample of ten others, and state the sample. The rest follow by pass.
- **Always say how many were done:** "8 of about 170 record types scored" goes in the score line.

## The method

Do the steps in order. Write every table down. Work from the data model and the code, not from the menu or a builder's report: a report is a claim.

### 1. List every record type and every event
A record type is anything a person or a machine writes down. Take the list from the data model. Add the ones that often have no table of their own: an alert, a notification, an export, a setting change, a sign-in, an approval, a job run, an import batch, a back-dated entry. Mark as **critical** each one that carries money, stock, rights or a legal duty.

### 2. Fill the connection row for each
Nine cells, a tenth wherever a device can lose its connection, and a proof mark. A blank cell is a wall until it is filled or fenced.

| Cell | The question | Filled when it names |
|---|---|---|
| 1 Born | Which screen, role, import, outside system or timer starts it? Every door, not only the main one. | Each door, its permission and what must be true first |
| 2 Stored | Which one record owns it? Who holds a copy? | One owner; each copy with its sync rule; the keys it shares with its neighbours |
| 3 Changes | What else must change in the same moment? | Each effect, inside one transaction; then what runs after it (a sync, a send) |
| 4 Shows | Which list, which record page and which person's home show it, for each role? | The screens; the link back from every linked record; search |
| 5 Counted | Which totals, tiles, reports, exports and emails include it? | Each figure and its one shared function; each exclusion with its reason |
| 6 Told | Who is told, by which channel, when, and what happens if nobody reads it? | The role, the channel, the wording and the escalation; or "nobody" with the reason |
| 7 May see and do | Which keys, which scope, what is masked, what is fenced? | The key names, the scope, the fence and its test |
| 8 Corrected | Wrong amount, wrong person, wrong day, entered twice, entered late: what is the path? | The reversing action (never an edit, never a delete), who may do it, the audit line and the screen that shows it |
| 9 Leaves | Closed, cancelled, merged, archived, exported, the person left, the branch closed: what then? | The end states, the export, the retention period and who inherits open work |
| 10 Offline | What may a device alone do to this record, and what happens when it returns? Required wherever a device can lose its connection. | What is allowed alone, what is blocked, and the rule at sync for each |
| Proof | What shows that each cell is true? | A file and line, a test name, or a screenshot at phone and laptop size |

### 3. Follow ten real actions end to end by hand
Pick the three most common, three that move money or stock, two corrections, one that crosses a module or a branch, and one started by a timer or an outside system. Make one of the ten an action started by a person outside the system (a supplier's delivery, a customer's dispute, an inspector's request). For each write: entered where · the action · rights checked · records written in the one transaction · what runs after it · the audit line · who is told · every place it then shows. Do it as the real role, on a phone and on a laptop. Write down every place you typed something the system already held. If the system cannot be reached, read the code path, mark the cells P1 and put the walk on the owner's list.

### 4. Check both directions of every link
For every link from A to B: B shows A, and Back returns to the same place with the same filters and scroll. Then draw two tables. **Who reads whom:** for each module, the modules whose records it reads. A module the owner's home never reads is a wall until a fence says otherwise. **Shared keys:** the ids that join records across modules. A record with no key in common with its neighbours is an island.

### 5. Check every number has rows and every row leads to its record
Walk each tile, total, report, export and email **backwards**. Name the one function that makes it, open its rows, add them up, and open one row's record. Then ask which doors from cell 1 the figure leaves out. A forward test does not find a missing door. The backward walk does.

### 6. Check every status has a next action and an owner
For each record with states, write the state table: state · who moves it · next states · what shows while it waits · its time limit. A state with no way out that is not a named end is a dead end.

### 7. Check every cross-module hand-off
For each hand-off write: what the sender saves; what exists on the receiving side one second later; how the news comes back; what happens when the receiving side is off, late or refuses. Nobody re-types what the system holds. For the states, actors and layers of a hand-off, run the grid in `anticipate-gaps`.

### 8. Check time
For each record type: what shows it in a week, at month end and at year end; which dates on it remind whom; what a late or back-dated entry does to a day already closed; how long it is kept and what removes it.

### 9. Check scope
For branch, legal entity, group and tenant: what is shared, what is local, and by which one mechanism; how each total across units says how complete it is; what an offline unit does to that total; which fences apply.

### 10. Score and list the walls
Use the score below. Give every wall a number, its kind (one of the ten) and a severity. Severity uses four words: **money** (it stops money, or a money or stock figure can be wrong or lost), **legal** (a legal duty can be missed), **service** (it stops service, or a person is not told or cannot act), **annoyance** (slower or harder, nothing wrong). Money and legal are severity 1, service is severity 2, annoyance is severity 3. A wall on a critical record type is severity 1.

### 11. Write each wall where it will be fixed
One row per wall: number · kind · severity · what happens, in plain words · evidence (a file, a search that found nothing, his words) · the prompt that will fix it · its state. Put a short "carried over" block at the front of that prompt. A wall that lives only in a chat is lost.

## The ten kinds of wall

Every example comes from the research: most were found in the owner's own systems, the rest in the benchmark and failure registers. Names are removed.

| # | Kind | How to spot it | Real example |
|---|---|---|---|
| 1 | Written, never shown | For each model, count the places that write it and the screens, reports and alerts that read it. | A lender's console wrote audit rows from fifteen module areas and showed them in only a handful of record histories. A property system stored whether each notice was delivered, and no screen showed it. |
| 2 | In its own module, missing from the owner's totals | Walk each top figure backwards and list the doors it counts. | A lender's "disbursed this month" tile was built only from call-centre referrals, so a walk-in loan never reached it. A property system's overview left out rent that was due and not yet charged, so the directors' totals understated what was owed. |
| 3 | The event does not start the next thing | Ask what should exist one second after the save that a person must not have to type. | Marking a job applicant "hired" created no staff invite; an admin typed the person again. A text message was logged as "requested" for someone to send by hand. |
| 4 | One-way link: the news does not flow back | Change B, then reload A. | Booking a loan did not tell the referral it came from, so two screens disagreed about one loan until a timed read-back. An agent phoning a customer could not see that the customer was in arrears. |
| 5 | Two sources for one fact, or two meanings for one word | Search for the same number, name or definition held twice. Ask which one wins. | A website priced from one file while the credit desk priced from a rate table. Two tools worked out one risk ratio in two ways. A property system reckoned a dollar stay in shillings in three places. |
| 6 | Stored, tiled, nobody told | Ask who finds out if they never open that screen. | An insurance expiry date had a field and a tile "which emails nothing". A "parked 3 days" alert showed in one app only. |
| 7 | A seam left off, or wired to one person | List every connection that hangs on a setting, an environment value or a hard-coded address. | One desk held the true application dates a regulator's file needed; the engine used them only when a setting was on, and it was off. Report recipients were hard-coded, one to a personal address. |
| 8 | No exit: dead-end states, orphans, things that never leave | For each state ask who moves it and to what. For each person, customer and branch ask what happens to everything that points at them when they go. | Deactivating a staff member handed back one module's work and left files, cases and approvals under a signed-out name. Uploaded statements and identity images were never deleted. A mobile-money payment stays "pending" for ever when a callback is missed, because the network does not send it again. |
| 9 | Half-arrived, or failed quietly across a boundary | Ask whether it can be here without its other half, or look complete when it is not. | An upload batch looked complete with rows missing. A key card marked lost in a property system still opened a door, because the lock command had not gone through. One enterprise till's group reports leave out a branch's sales during an outage, and its documents show no mark that says so. One mainstream till ends a stock transfer the moment the sender taps, with no receive step. A page was handed to the owner with fifteen pictures linked and none of them sent; it looked whole to the person who made it, because the files were in his own folder. |
| 10 | A typed reference instead of a link, and fence leaks | Check each id is a link the database enforces. Check test and training rows cannot reach real lists. | A car booking held a loan number as plain text, so trips made for a loan never showed on that loan. Test enquiries became real prospects in a call pool. |

## The rules

Each rule has a check. A rule with no passing check is not met. The only exception is a fence, with its row in the fence register.

| # | Area | Rule | How to check |
|---|---|---|---|
| C1 | Write | One action, every effect, one transaction. The action that saves a record also writes all that follows from it (balance, stock, status, the next module's row, the audit line), all or nothing. | Stop the server in the middle of the action 100 times. No half-written set exists. |
| C2 | Write | A module changes another module's records only by calling that module's own function inside the transaction. | A lint rule fails on a database call outside the owning module. |
| C3 | Write | Each fact has one owner record. Other places link to it. A copy names its sync rule. | List every field held twice. Each has a rule or a review item. |
| C4 | Write | Every money, stock and state action carries a request key. A replay gets the first answer. | 20 rapid taps and a queue sent twice make one record. |
| C5 | Write | A reference to another of our records is a link the database checks, never typed text. | Schema scan: no free-text field named like an id, a number or a reference. |
| C6 | Write | Our own row is written first. Every outside send goes through an outbox and counts as sent only when confirmed. | Block the outside service. The row exists and the send waits in a queue a person can see. |
| C7 | Write | When two sources disagree, one open review item is raised. Nothing changes silently. | Plant the same mismatch twice. Exactly one open item exists. |
| C8 | Write | A built part that nothing calls is not done. | Every action and job has a caller that starts at a screen, a timer or an outside event. |
| C9 | Show | Every record type has one home page with its own address, and every list row opens it. | Walk each list. Every row lands on a record page. |
| C10 | Show | Every record page shows its history as one timeline, and each linked record as a link. | Open one record of each type. The timeline holds its audit lines, messages and corrections. |
| C11 | Show | Links are two-way. If A shows B, B shows A. | `check:way-back` over the link registry. |
| C12 | Show | Every page has a way out and a way back to the same place, with filters and scroll kept. | `check:way-out`, and the wiring walk in `moses-build-standards`. |
| C13 | Show | Every new record type is added to search, to audit, to export and to at least one dashboard or report, or it carries a written fence. | `check:registries` reads one hand-kept file of record types; a model missing from that file fails the check. |
| C14 | Show | Each role's home holds one "needs me" list that every module adds to, oldest first, each row with its age. | Create one waiting item in each module. Each appears on its owner's home. |
| C15 | Show | An action is offered wherever its record appears, and returns the person to where they were. | Start the action from three different rows of one record. Each comes back to its row. |
| C16 | Count | One function per figure. The tile, the rows page, the report, the export, the email and the test all import it. That includes the one function that turns a business date into a time range. A new sum needs a written ruling. | `check:one-figure`. Records at 23:59 and 00:01 appear once each in every report. |
| C17 | Count | Every figure opens its rows, and the rows add up to the figure. | For each tile, the rows page total equals the tile. |
| C18 | Count | Every figure shows its "as at" time and, on tap, how it is worked out. An empty figure says why. "Nothing assigned" never looks like "no data". | Stop the feed. Each tile shows its age. |
| C19 | Count | Every figure includes every door its record can come through. | Create the record through each door in cell 1. The figure moves each time. |
| C20 | Count | Reports tie out every night: by item = by category = by person = payments plus unpaid. | `test:tie-out` on seeded data and on every closed day. It fails loudly. |
| C21 | Count | One word, one meaning. A glossary of status and figure words (paid, closed, sold out, approved) is used by every layer and report. | Each glossary word maps to one function or one state. |
| C22 | Count | A sent report and a closed day are sealed snapshots. Late data is listed as "arrived after close" with a restatement line. | Sync a record after close. The snapshot is unchanged and the mark shows. |
| C23 | Tell | Every event has a row in the notification matrix: who is told, the channel, the wording, what happens when it is not read. "Nobody" needs a reason. One event makes one message per person, and each message opens the exact record. | Each event in the record list has a matrix row. Fire one twice: one message, and its link lands on the record. |
| C24 | Tell | Every notification is stored, shown in-app, and carries its delivery state (sent, delivered, failed) on a screen. | `check:notice-home`. Fail one send and find it on the screen. |
| C25 | Tell | A stored date that matters (an expiry, a due day, a promise) has a reminder with a named receiver. A tile alone does not count. | Set the date to tomorrow. The receiver gets the reminder. |
| C26 | Tell | An unanswered request reminds once, then moves to a named next person. Time never approves. | Leave a request past its limit. It escalates and stays undecided. |
| C27 | State | Every status has an owner, a next action and at least one way out, or it is a named end. | `check:state-exit`, and the state table from step 6. |
| C28 | State | Anything that waits has a time limit and named exits. | Drop every callback in a test. Every pending item still resolves. |
| C29 | Hand-off | A hand-off creates the receiving side's record or task in the same action. Nobody re-types what the system holds. | Do the hand-off. The receiver's list shows it with no typing. |
| C30 | Hand-off | News flows back. When the receiving side moves, the sending side's screen shows it without waiting for a third system. | Move the receiving record. Reload the sender's page. |
| C31 | Hand-off | When a person leaves, a branch closes or a customer goes, every open thing they own passes to a named person in the same step. | Deactivate a seeded user who owns one open item of each kind. None stays under that name. |
| C32 | Hand-off | Where two products meet there is a written contract and an append-only thread. A change takes effect when both sides have accepted it. | The contract and the thread exist. The last change carries both acceptances. |
| C33 | Hand-off | Every seam that hangs on a setting, an environment value or a recipient is listed with its default and who may change it. Recipients are settings, never hard-coded. | Search the code for hard-coded addresses. The seam list matches the settings screen. |
| C34 | Jobs | Every background job has a visible state, a last run, a last error and a retry. | `check:jobs-visible`. Break one job and find it on a screen. |
| C35 | Outside | Every import and integration shows "last synced", how many items wait, and an error place where a person can act. A broken connection raises one banner and one message, once. | Block the connection. The age, the count and one alert appear. |
| C36 | Outside | An import or batch is never "complete" with rows missing. Rejected rows are kept, counted and listed. | Import a file with three bad rows. The batch says 3 rejected and lists them. |
| C37 | Outside | The state of a device or an outside system is shown only after it confirms. Waiting or failed is said in words for as long as it is true. | Hold the command. The screen says waiting, not done. |
| C38 | Outside | Offline is a delay, never a loss. Each event carries device time, server receive time, branch and business date, and lands on its true day. | Sell offline and sync the next day. The sale sits on the day it happened. |
| C39 | Rights | Every permission key is enforced by a route or action. Every route or action checks a key. A control is shown by the same key its action checks. | `check:keys-enforced`, `check:routes-keyed`, and the nav binding test. |
| C40 | Correct | Nothing is edited in place or hard-deleted. A correction is a new record that points at the old one, with a reason. | `check:no-delete`. The app's database user cannot update or delete history. |
| C41 | Correct | A back-dated or late entry is a new, flagged record. It lands on its own day and marks that day "changed after close". | Post one into a closed day. The flag, the audit line and the alert exist. |
| C42 | Audit | Every change writes one audit line (who, acting as, approved by, device, branch, both times, before, after, reason), and every line can be read on a screen by record, by person and by day. | Each action in the hand walk leaves its line. Open "who changed what" and filter three ways. |
| C43 | Leave | Every record type has a written end: its end states, its retention period and what happens to things that point at it. | Cell 9 is filled for every type. Uploads and personal details have a retention job that has run. |
| C44 | Scope | Every record carries its tenant, legal entity and branch. Scope is enforced below the endpoints. | Call every endpoint with another branch's token. Nothing comes back. |
| C45 | Scope | Every total across units says how complete it is ("4 of 5 branches, oldest last seen 14:02") and is provisional until every included day is closed. Rankings leave out incomplete units and say so. | Take one branch offline. The total says 4 of 5 and the ranking leaves it out. |
| C46 | Scope | Shared against local uses one mechanism: a group record plus one override row. An override shows a badge in the branch and a count at group level, with a filter and a reset. | Override one value. The badge, the count, the filter and the reset all work. |
| C47 | Scope | A group change travels as a named change set with a state for each branch. Roll-back is one action and writes history. | Publish, then roll back. Both show in the audit stream. A branch that missed it is flagged. |
| C48 | Fence | A fence is one row in the fence register (what is kept apart, why, who decided) with a test that fails when it leaks. Any new query over a fenced table carries the filter. | `check:fences`. |
| C49 | Leave | Every record an outsider can ask about can be found from what that person holds (a receipt number, a payer's reference, a date and an amount) and shown or exported by a named role in one step. | Find a bill from the last four digits of the payer's number and the amount. |

## The automated checks

Sixteen checks, each with the fault to plant, are in `references/checks.md`. Read it when writing a build prompt or adding a gate. Each check is shown red on its planted fault, then green, then added to `verify`.

## The score

**Proof marks.** P2 proven: a file and line, a test name, or a screenshot at phone and laptop size. P1 stated in a spec or a research note, not yet seen working. P0 empty or unknown. A fence counts as P2 only with its rule and its test named. "Not applicable" needs one written reason.

1. **Headline** = record types with all their cells at P2 (nine, or ten where the Offline cell applies) ÷ all record types.
2. **Cells** = cells at P2 ÷ all cells. It shows progress between passes. Never report it alone.
3. **Walls open**, by kind and by severity.

**Worked example.** Eight record types of a lender's console were scored. Two had all nine cells proven. 60 of 72 cells were proven. The honest line is: "Connected 25 % (2 of 8 record types) · cells 83 % (60 of 72) · a sample of 8 from about 170 models · read from files, no screen opened." A system can be 83 % wired and still fail three record types in four.

**How to report it honestly.** Lead with the headline, never the cells figure. Say how many record types were scored out of how many exist. Say what the proof rests on: files read, screens seen, actions walked. Never round up. Never count P1 as proven. When a wall rests on a search that found nothing, say so. The scorer is a session that built none of it. A design that is not built scores P1 at best: report it as "designed, 0 % proven". Every connection table in a direction document carries its proof row, even when every cell is P1.

**Pass mark (a proposal until Moses rules on it).** Critical record types 100 %. All record types at least 90 %. No cell at P0. Every fence with a passing test. Under the pass mark is not done; there is no "done with a follow-up".

**Stop rule.** Repeat until a pass adds no new record type and no new wall, then apply the stop rule in `anticipate-gaps`. The lenses here: the data model · each role's day · each report read backwards · each outside system · the hand walk.

## Templates

**The connection row.** One row per record type, with its proof row under it. Keep the table in the repository. Add an "Offline" cell for anything used on a device that can lose its connection.

| Record type | 1 Born | 2 Stored | 3 Changes | 4 Shows | 5 Counted | 6 Told | 7 May see and do | 8 Corrected | 9 Leaves |
|---|---|---|---|---|---|---|---|---|---|
| Name (C if critical) | … | … | … | … | … | … | … | … | … |
| Proof | P0 | P0 | P0 | P0 | P0 | P0 | P0 | P0 | P0 |

**One act, followed to every place it shows.** From the working prototype in the `dashboard-craft` skill (`kit/index.html`), where a script presses the button and looks:

| The owner does this | It must change here, at once | It must also |
|---|---|---|
| Approves a write-off of 4 kg of goat ribs | The count on the bell · the count on the bottom bar · the list on the home · the Alerts page | Stay under "Done today" with what was decided |
| Records a payment from a venue that owed | The "Not paid" list · what was collected for the month, its share and its chart · the flag on that venue's row · the invoice, now "Paid" | Leave no venue wearing a debt it has paid |

Write this table for the ten actions of step 3. If a place is missing from the middle column, that is a wall.

Worked rows are in `references/filled-rows.md`: a void, a stock transfer, a mobile-money payment and a requisition in a restaurant POS, and a payment in a property system read from its code. Open it before filling the first row of a new project.

## What to hand back

- The record list: how many types, which are critical, and what it was built from.
- The connection table, every cell marked P0, P1, P2 or fence. Proposed home: `docs/CONNECTIONS.md`.
- The ten traced actions, and which were walked by hand.
- The who-reads-whom table and the shared keys.
- The state tables and the notification matrix.
- The fence register: each fence, its reason, who decided, its test.
- The wall list: number, kind, severity, evidence, the prompt that fixes each, its state.
- The score line, with what it rests on and what could not be seen.

## Done when

- Every record type the work touches has a row. No cell is P0. Every fence has a passing test.
- Critical record types are at 100 % and the whole is at or above the pass mark.
- Ten actions have been followed end to end as the real role, at phone and laptop size.
- Every automated check exists, was seen red on its planted fault, is green, and runs in `verify`.
- Every open wall has a numbered row and sits at the front of the prompt that will fix it.
- A session that built none of it did the scoring.
- The score and the open walls are printed in the milestone report.

## Where this came from

| Source (read 26 Dec 2026) | What it gave this skill |
|---|---|
| MARU Credit: eleven staff apps on one database | The five joining mechanisms, twenty walls, six fences, "every figure is the sum of its own rows", the nine-cell row, the ten kinds of wall, the score |
| Nimbus PMS | One action writes every consequence in one transaction; one function per figure; two-way links by registry; the test that fails on a page with no way out; the six-question table; ten traced actions; the walls it still has |
| Kura and its shared inbox | A written contract and an append-only thread where two products meet |
| Nimbus POS research: command centre | How complete a group total is; one override row; change sets and roll-back; the offline branch |
| Nimbus POS research: requisitions | The notification matrix; state tables in which every state has an exit |
| Nimbus POS research: loss and failures | Reports that disagree and the nightly tie-out; the audit trail rules; the four exits of a pending payment |
| `anticipate-gaps` | Where a gap is written; the stop rule; "built, tested and called by nothing" |
| `moses-build-standards` | Nothing hard-deleted; the outbox; the wiring table; checks shown red on a planted fault |
