# J1 report: the join, the screens T15 changed, what T14 asked, and the proof

Branch `j1/join`, from `t14/screens-final` (854764f9). Web :3400, API :4400, databases `nimbus_event_j1_*` (all dropped at the end). Decisions D1 to D33 are in `reports/J1_PROGRESS.md`; each is referred to here by number. The tests outside J1's own that J1 updated (rule 23) are listed there too.

Evidence grades: [live] driven on the running stack as the real person; [emulation] driven on the running stack with one outside party stood in for (the mobile-money network); [code] read in the code or proved by a unit test; [asserted] said without a check in this session.

**To go back:** `854764f9` (the base, before the merges).

## Done when, line by line

COUNTED-RESULTS

## Phase 3: each line red first, then green

| Line | Red | Green |
|---|---|---|
| Idempotency-Key on split | `phase3_red_api_2.txt`, `phase3_red_seating.txt`: "a split by guest sent twice with one key splits once" ✕ | `phase3_green_j1.txt` (10/10) |
| Idempotency-Key on seating moves | the same files: "moving a table twice with one key moves it once" ✕ | the same |
| Idempotency-Key on refunds | no red: the API already refunded once for one key before J1, and the red run passed (D30). Settled by D30; the screens now send their keys (D18, D26) | `phase3_green_j1.txt` |
| A print job carries its bill number, version and total | `phase3_red_api.txt`: "the queue shows which bill the paper was, its version and its total" ✕ | `phase3_green_j1.txt` |
| A second open order on a table is refused unless it is a second bill | `phase3_red_api.txt`: "a new order on a table with an open bill answers 409 TABLE_HAS_OPEN_ORDER" ✕ | `phase3_green_j1.txt`; D12 |
| A reservation's day is the branch business day | `phase3_red_api.txt`: "a booking at 01:30 belongs to the business day before" ✕ | `phase3_green_j1.txt` |
| `CreateRefundDto.amount` accepts a string | `phase3_red_api.txt`: "a refund of "2500" (a decimal string) is taken as 2,500 exactly" ✕ | `phase3_green_j1.txt` |
| The mince finding | `mince_red.txt` and `mince_finding.txt`: the demo venue tracks no dish, so no mince row (D17) | settled by D17: the report and recipe are right; the venue's set-up is the owner's call |
| S22: a matrix row for `pos:menu:availability:write` and the two till routes | `s22_red.txt`: "the matrix file has a row for pos:menu:availability:write" ✕ | `rights_matrix_and_j1.txt` (19/19) |
| S23: the menu case voids its own orders and passes ten times on one database | `s23_red.txt`: T11's file (6a2351a2) ten times on one venue, 8 failed | `s23_green.txt`: 20 of 20 |
| ARCHITECTURE.md says how access tokens are signed | a document line, no test to fail: settled by reading it (D32) | `docs/ARCHITECTURE.md:100` (ES256 key pair with a key id, never a shared secret) |
| S16 strict (a MoMo refund waits for its reference) | `phase3_red_api.txt`: "without a reference it stays PENDING …" ✕; "It was not sent": `s16_not_sent_red.txt` | `s16_unit_green.txt` (21/21), `s16_not_sent_green.txt`, `phase3_green_j1.txt` |
| D24, onboarding without its job part | `onboard_part_red.txt` (500) | `onboard_part_green.txt` (400) |

(`s16_red.txt` is a run cancelled in the queue before it ran; it is not cited.)

## Connection rows

### A mobile-money refund

| Step | Where | Proof |
|---|---|---|
| Born | The supervisor's paid bill on the Floor (`/supervisor/floor?orderId=…`, "Refund"), `POST /api/pos/orders/:id/refunds` (`pos:refund:create`). With no network reference it is `PENDING`, `metadata.awaitingReference: true` (D8). A refund for an earlier day goes to a manager first (an approval request) | section6 line 4, night act B [emulation] |
| Shown | "Money to send back" on the supervisor's Approvals, Waiting (D23), from `GET /api/pos/refunds/awaiting-reference`; the bill's receipt shows refunds given and what was kept (line 7) | section6 line 4, night act B; `MoneyToSendBack.tsx` [emulation] |
| Counted | Only `COMPLETED` refunds count as given back: the receipt, Sales by waiter (`report-book.service.ts`), the payment's own state. The refundable balance holds `PENDING`, so the same money is not refunded twice while it waits (D19, D20) | `j1-join.e2e-spec.ts` S16 cases [live]; night act B asserts `PENDING` then `COMPLETED` |
| Told | No message leaves the venue. The person who asked sees "Saved. Send the money from the venue's phone, then type the network's reference under Money to send back, in Approvals."; a refund for an earlier day reaches the manager's Approvals inbox as a request | `ReceiptsScreen.tsx` refund sheet [code] |
| Corrected | The reference typed → `COMPLETED`; never sent → "It was not sent" with a reason, `POST /api/pos/refunds/:id/not-sent` → `DECLINED`, audited `REFUND_NOT_SENT`, the bill refundable again (D19). Every write carries an Idempotency-Key. A wrong reference typed by mistake has no undo route (owner list) | `j1-join.e2e-spec.ts` not-sent case (red `s16_not_sent_red.txt`, green `s16_not_sent_green.txt`); night act B [emulation] |

### Letting a person in

| Step | Where | Proof |
|---|---|---|
| Born | A manager or accountant: Invitations (`POST /api/onboarding/invitations`), opened on the till (`accept-on-till`), where the person types their own password. A frontline person: Staff, "Add a person" (`POST /api/hr/frontline-staff/onboard`, now refusing a body without its job part with 400, D24) | Invitations: section6 line 1, driven on screen [live]. Frontline: night act A and section6's frontline case add the person through the API route itself (the Staff "Add a person" form that calls it is [code], `staff-context.ts:324`), then open the PIN step on Staff and let her choose her PIN on the till, on screen [live] |
| Shown | The Invitations list (Waiting, In) and Staff (the person's record, PIN or password status); the PIN hand-over card, with no code on screen | section6 lines 1, 2; token search [live] |
| Counted | The person is on Staff and in the branch's people from the moment they are added; on shift only once they open one (`/shifts/on-now`) | night act A signs the new cashier in [live] |
| Told | No email is sent (D6, D7). The manager opens the step on this till and hands the screen over; the forgot-password screen says "Ask your manager at the till" | section6 line 3 [live] |
| Corrected | `PATCH invitations/:id/revoke`; a password reset started on Staff and finished on the till (`complete-on-till`); "Send … a PIN reset" for a PIN person. A password for someone holding more than the manager is the Owner's to open (`TARGET_HOLDS_MORE_RIGHTS`); the Owner now reaches Staff and Invitations from More (D22) | section6 lines 1, 2 [live] |

## The fresh reader

READER-RESULTS

## For the owner

OWNER-LIST
