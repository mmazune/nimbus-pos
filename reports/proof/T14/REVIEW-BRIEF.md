# T14 phase 5 — brief for the fresh reviewer

You built none of this. Score each screen against its drawing with the rubric in
`~/.claude-x5/skills/slow-qa/references/rubric.md`: twelve points 0–2, pass at 20 of 24 with no zero.
Look at each picture yourself (Read the PNG). Write one row per screen:
`| Screen | Score /24 | Lowest points | What would lift it (one line) |`.

Allowances (as T12's reviewer had): demo figures and row counts may differ from the drawing; two
screens captured at different moments may show different figures; on full-page phone captures the
bottom bar sits over content mid-page. A screen with no drawing of its own scores 1 on brand finish
unless it follows the pattern named for it.

## The screens

1. The four touch screens of T11 decision 28 — drawings in `design/screens/png/`:
   Pay-Bill-Changed, Supervisor-Approvals, Kitchen-Store, Store-Count.
2. The 25 back-office screens of T12 decision D18 (list in `reports/T12_REPORT.md`, D18) — drawings in
   `design/screens/png/`, report screens follow the shared report layout.
3. The new screens of T14 phases 2–4: Supervisor-Void (ask), the PIN pad on the asking device,
   Discount (ask), Supervisor-Approvals with a request open, Supervisor-Team (on shift now), Bill and
   Bill printed, Pay-Bill-Changed, Pay-Paid-Receipt (the paid screen with Print receipt, drawing Pay-Paid), Print-Queue (drawing in
   `reports/T14-drawings/Print-Queue.html`, T14 decision 10, not yet approved by the owner),
   Offline-Held (Order held, Floor not connected).

Side-by-side pictures, where a drawing exists: `reports/proof/T14/beside/` (drawing left, built right).

## Where each built picture is (all taken on the final build, on a fresh demo venue)

- T14 screens (group 3) and Pay-Bill-Changed, Supervisor-Approvals: `reports/proof/T14/<Screen>[-Phone].png`; the pairs in `beside/`.
- Kitchen-Store, Store-Count: `reports/proof/T14/t8/phase5-Kitchen-Store-1280x800.png`, `phase5-Store-Count-{1280x800,390x844}.png`.
- The 25 of D18: `reports/proof/T14/t12-rerun/<Screen>.png`, by the names in T12's D18 list (Owner-Today-Laptop, Accountant-Phone-Costs, Owner-Alerts-Phone, Owner-Branches, Report-<key>[-Phone], Day-Close-*, Manager-Item[-Phone], Manager-Waste-Report). Report-<key> screens with no drawing of their own follow `Report-Day` / `Report-Day-Phone`.
- The whole night, for context only (not scored): `reports/proof/T14/night/`.

## Round 2: the screens to score

Round 2 scores only the screens whose built picture was taken again on a changed build (commit f5cd4012 or later). Score each one fresh, from its picture and drawing alone. The other D18 screens keep their round-1 score.
- Group 1: Pay-Bill-Changed (laptop and phone), Supervisor-Approvals (laptop and phone), Kitchen-Store, Store-Count (laptop and phone).
- Group 2: Report-sales-by-hour[-Phone], Report-sales-by-waiter[-Phone], Report-to-buy[-Phone], Manager-Waste-Report, Report-stock-movements.
- Group 3: every screen in `reports/proof/T14/` (laptop and phone), Pay-Paid-Receipt included. Held-Table-Taken has no drawing: not scored.

## Round 3: the screens to score (the last round)

Round 3 scores only the screens whose picture was taken again on a changed build after round 2. Score each one fresh, from its picture and drawing alone.
- Bill-Printed, Bill-Printed-Phone (drawing Bill-Phone, as paired in `beside/`).
- Pay-Paid-Receipt, Pay-Paid-Receipt-Phone (drawing Pay-Paid / Pay-Paid-Phone).
- Pay-Lost-Answer (drawing Pay-Paid: the shot is the paid screen after the lost answer).
- Approvals-Stale (drawing Supervisor-Approvals).
- Print-Queue, Print-Queue-Phone (drawing `reports/T14-drawings/Print-Queue.html`, picture `reports/T14-drawings/Print-Queue.png`).

## What to write

Return (do not write files): one row per screen as above, then the two lowest named, then any Blocker (a Floor item from the slow-qa skill) on its own line. The builder saves it, unchanged, as `reports/proof/T14/SCORES-round<N>.md`.
