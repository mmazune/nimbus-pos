# J1 report: the join, the screens T15 changed, what T14 asked, and the proof

Branch `j1/join`, from `t14/screens-final` (854764f9). Web :3400, API :4400, databases `nimbus_event_j1_*` (all dropped at the end). Decisions D1 to D25 are in `reports/J1_PROGRESS.md`; each is referred to here by number.

Evidence grades: [live] driven on the running stack as the real person; [emulation] driven on the running stack with one outside party stood in for (the mobile-money network); [code] read in the code or proved by a unit test; [asserted] said without a check in this session.

**To go back:** `854764f9` (the base, before the merges).

## Done when, line by line

(filled in below as each proof lands)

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
