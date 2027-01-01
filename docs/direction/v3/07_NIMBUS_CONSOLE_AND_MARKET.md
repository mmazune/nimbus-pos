# Nimbus console and the market (direction v3, document 07)

> **28 Dec 2026, V3-57: URA receipts (EFRIS) are out for now.** Skip every line below about EFRIS, fiscal numbers, the URA queue, its alarms, its day-close gate and URA's acceptance of the till. VAT, the TIN on the paper and the company record stay. The newest rulings are in `13_WHOLE_APPLICATION.md`.

Written 26 Dec 2026. Nothing here is built. It answers I1 to I3 and decision V3-23, and gives the market facts behind owner decision O8. Words: the **Business** is the client that is billed; a **venue** is one branch of a Business, a word used only in this console and the data product (GG §2.1 row 5); the bare word "account" is not used (GG §2.1 row 10). Grades: [V] seen, [2H] second-hand, [PK] from memory, [P] proposal, UNKNOWN.

## In short
1. The console is a small, separate app for Nimbus staff. Half of its engine exists but no role can call it: plans, subscriptions, an ops portal, support sessions, a device register. The work is to switch that on by rule, put billing fields on the Business above the branch, and add four things that do not exist: invoices with payment matching, a licence lease, device heartbeats, and access granted by the venue.
2. Non-payment never stops a night's service. Reminders run for 14 days, back-office limits start on day 15, and from day 30 the next business day does not open. Every change bites only at an "open day" after a completed day close. A signed 14-day licence on each device keeps an honest venue with bad internet trading.
3. Nimbus must issue its own invoices through EFRIS, and some clients will lawfully pay 94 % and send a tax certificate. An invoice is settled when cash plus certificate equals the total. Mobile money cannot be debited silently, so each cycle is an invoice plus a pay prompt, and annual prepay is pushed.
4. Nimbus staff see totals only. Bill-level detail needs a grant made by the venue: 24 hours at most, read-only, shown to the venue while it is live and afterwards. No Nimbus role can touch a venue's money, PINs or pay.
5. "Like Robinhood" means one lead number and one picture a screen, with depth one tap down. The picture is **the wall of venues**: a line a venue, a brick a month, blue paid on time, gold late, red not paid. Below about 20 venues every share reads "1 of 8", never "12.5 %". First version: 12 screens, 30 measures, 25 questions each within two taps.
6. A Kampala venue can buy Simphony through Pesapal (price not public), a SambaPOS box (about UGX 3.8 million in year one), Odoo through a partner, a Nairobi product (about UGX 5.0 million), a shop till, or keep a book. Buyers ask about offline and payments first. Analytics wins renewals, not first sales.
7. Prices are placeholders (O8): Service UGX 250,000 and Control UGX 450,000 per branch a month, Group UGX 300,000, set-up UGX 1.5 to 2.5 million. Break-even is near 83 paying venues on nine named assumptions. A switch takes 21 days with two Nimbus people on the floor on the first night. PINs and open tabs never come across by export.

## Evidence
W8 (console: 60 questions, 98 measures, lifecycle, look) · GF (market, prices, switching, support, contracts) · GC §3, §8, §9 (tax on Nimbus's own invoices, recurring billing) · GE §3 to §5, §7, §8 (rules the console must obey) · GB §7 (device register and health) · W7 §3, §4 (data coverage) · D1 §5.3, §5.9 to §5.11 (code that exists) · GG §2, grid 12, §4 (contradictions and gaps) · `design/REVIEW.md` (the console home as drawn) · skill `skills/dashboard-craft.SKILL.md`.

## What Moses asked
| Id | His words (short) | Answered in |
|---|---|---|
| I1 | "as a co-founder, I need my own command centre, what statistics would I want to see" | §5 (25 questions, 30 measures), §8 (screens) |
| I2 | "see my clients, which ones have paid up, the high users, system health" | §2 to §4 (clients, paid up), §5 rows 17 to 19 (high users), §6 (health) |
| I3 | "simple, easy to use as the PMS. I should not see junk lines… should look like Robinhood, a lot of dashboard analytics" | §10 (the look), §8 |

## What exists today
All [V] from D1 §5.3, §5.9 to §5.11 and GB §0, read on branch `t13/engines-4`. W8 could not see the code and designed beside it (W8 §12 item 1). The old clean-up plan would delete `billing`, `ops-portal` and `tenancy`; phase P0 amends it (finding F2).

| Piece | State | Where | What is missing |
|---|---|---|---|
| Business and branch | Built, live | `Organization` (legalName, taxId, status), `Branch`, `Membership`, `modules/tenancy` | Billing contact, payer, type (client, demo), reseller; the legal-entity record (made in P2, V3-28) |
| Plans and subscriptions | Built; every route answers 403 | `Plan` (priceMonthly, priceAnnual, trialDays, gracePeriodDays, maxBranches, maxUsers), `Subscription` (7 states), `UsageMeter`, `modules/billing` | A suspended Business can still sell and sign in; `checkPlanLimit` blocks a new branch where the rule is "bill, never block" |
| Nimbus ops portal | Built; 8 `ops:*` keys never seeded | `modules/ops-portal` (873 lines, 14 routes: customers, subscriptions due, grace period, onboarding pipeline, support sessions, plans) | Health, usage ranking and revenue views; any screen |
| Paying Nimbus | Half-built | `modules/billing-pesapal` (917 lines: order, callback, IPN) | Whether a callback is live: UNKNOWN. D1 lists no invoice, matching, withholding or reminder record |
| Support sessions | Built; 403 for all | `SupportSession` (reason, expiresAt, openedBy, closedBy) | The venue's grant, a read-only role, the venue's own access page |
| Device register | Half-built | `modules/device-registry`: `Device`, `PrinterRoute`; alert kind `DEVICE_DOWN` | `lastSeenAt` is never written; no key per device, no app version, no queue depth, no screen (GB §0) |
| Flags, training state, onboarding | Built; 0 screens | `controlplane` (FeatureFlag, MaintenanceWindow, TrainingSession; 12 routes); `modules/client-onboarding` (1,305 lines) | Rings, version floor, rollback; the 20-item checklist and its go-live gate |
| Audit, sending, clock, Nimbus staff | Missing | `AuditLog` has no Business or branch column and no before and after; "nothing is sent"; no job runner; no person who belongs to no Business | P2 builds the first three; this document adds the Nimbus staff identity |

## The design
### 1. Records and plans
| Record | Fields (names only) | Note |
|---|---|---|
| Business and venue | billing_contact, payer_legal_entity_id, type (client, trial, demo, internal), reseller_id, state, state_since, custom_grace_days; per venue: area, venue_type, usual_trading_hours, go_live_date, paused_until | The built `Organization` and `Branch` (V3-2). Only type "client" counts in any measure |
| Plan and price list | plan_code, name, price_month, devices_included, features[], price_list_version, effective_from, group_fee, extra_device_price, ladder, set_up_fees | The built `Plan`; its limits become billing lines |
| Subscription | business_id, plan_code, term (monthly, 12 or 36 months), start, renews_on, prepaid_until, price_locked_until, discount, discount_ends | Built; its seven states map onto §2 with no second enum (GG row 42) |
| Invoice | number, business_id, payer_legal_entity_id, lines[] (one per branch), net, vat, total, issued_on, due_date, efris_fiscal_number, state (draft, issued, part_paid, paid, in_dispute, credited) | New. Never edited after issue |
| Payment and withholding entry | amount, method, payer_number, payer_reference, received_at, matched_invoice_id, recorded_by, confirmed_by; base, amount, counterparty_tin, certificate_no, certificate_state | New; the withholding entry has the venue's own shape (GC §14.1) |
| Reminder entry; lifecycle entry | invoice_id, day_offset, channel, sent_at, outcome; from_state, to_state, at, by, reason_code | New. A reason code on every churn, pause, credit and grace extension |
| Licence lease | device_id, issued_at, valid_until, business_state, lock_date, entitlements, signature | New |
| Device and heartbeat | The built `Device` plus appVersion, outboxCount, oldestUnsentAt, clockOffsetMs, printerStatus, storagePersistent, revokedAt (GB §7.1) | Extended, not replaced |
| Usage day | venue_id, business_day, orders, covers, bills, net_sales, tenders{}, active_devices, active_staff, features_used[] | New roll-up; the only venue data the console reads by default |
| Access grant; session; entry | granted_by, scope (view, act), areas[], expires_at, ticket_id; nimbus_person, started, ended, reason; what was opened or changed | Extends `SupportSession`; the entry is written into the venue's own audit stream |
| Ticket; onboarding project; import batch; loaner; partner; commission; contract acceptance; release and flag; audit entry | Fields in GF §12.1 and W8 §11.1; audit entry: actor, action, target, at, reason, before, after | New, except flags (`controlplane`). Audit is append-only |

Plans (placeholders, O8): **Service** (sell and close cleanly), **Control** (Service plus stock, recipes, requests, loss and all analytics), **Group** (Control at every branch plus the command centre). Stock and recipes are the dividing line (GF §5.2). **NC-1** A plan limit bills and never blocks: the till allows the extra device, flags it, and the next invoice carries it after one notice (W8 §8 row 33; GG row 43).

### 2. Lifecycle states
| State (built enum) | Entered when · moved by | What the POS does | Billed | In recurring revenue |
|---|---|---|---|---|
| Lead (new) | Nimbus staff add a prospect | Nothing exists. The shared demo venue may be shown | No | No |
| Trial (TRIAL) | A prospect gets a private copy of the demo venue for 14 days · Sales | Full product on invented data, marked DEMO on every screen and printout. Never on the venue's own floor | No | No |
| Onboarding (PENDING_PAYMENT) | Order form signed and set-up fee paid · Founder | Full product. The 20-item checklist drives set-up | From sign-off (day 14), or 30 days after signing, whichever is first | From the first invoice |
| Live (ACTIVE) | First trading day with a day close · timer | Normal | In advance each cycle | Yes |
| Past due: reminded, days 1 to 14 (GRACE_PERIOD) | Invoice unpaid after its due date · timer | Unchanged. Owner and manager see a quiet banner with the amount and a Pay button. Floor staff see nothing | Reminders | Yes |
| Past due: restricted, days 15 to 29 (PAST_DUE) | Still unpaid, at the next open day · timer | Locked: dashboards and analytic reports older than the current business day; adding devices, staff or branches. Everything in NC-6 works | Reminders and a call | Yes |
| Suspended, day 30 on (SUSPENDED) | Still unpaid, last day closed · timer proposes, two Nimbus people confirm | A new business day does not open. Open bills can be finished and paid. The owner can see, export and pay | Stops after the current invoice | No |
| Paused (new) | The venue asks, per branch, up to 3 months a year · Founder | No new business day at that branch. Data readable | 20 % of the fee (placeholder) | No |
| Churned (CANCELLED) | 60 days unpaid, or a cancellation at period end · timer | Owner only, read-only, full export, for 180 days | Final statement | No |
| Archived (new) | 180 days after churn · timer | No sign-in. Personal data deleted; a deletion statement is sent | No | No |

Rulings. W8 proposed a 30-day free live trial; GF found a live floor costs UGX 1.2 to 1.7 million of labour to set up, so the trial is a demo copy, plus 60 days' subscription back if the venue leaves after a completed go-live (GF §9 row 14). W8 and GF proposed 90 days after churn; GE §4.4 (round 2) set 180 days read-only with export, then deletion, and V3-34 follows it. Records are kept 5 years after the tax period [V GC §4.1].

### 3. The lock rule and the licence lease
- **NC-2** Service acts never lock. Insight and growth acts lock first. Nothing changes during an open business day (V3-23; W8 §4.1). No leader documents such a rule: Lightspeed restricts to the billing page on day 21, Shopify freezes the store [V W8 §0 item 3].
- **NC-3** A state change reaches the POS only at the next "open day" after a completed day close. A day never closes by itself; it opens by itself only if the day before is Closed and the Business is not Suspended (GG row 15).
- **NC-4** No move to Restricted or Suspended while the Business has an unmatched payment in the queue, an invoice in dispute, or while a mobile-money outage is open (lock dates extend by its length) (W8 §4.4, §8 row 24).
- **NC-5** Suspension is proposed by the timer and confirmed by two Nimbus people; one founder may lift it or extend grace with a typed reason, shown on the venue's timeline. W8 had it fully automatic; GE §5 rule 10 requires two people.
- **NC-6** Never locked before Suspended: selling, kitchen, printing, stock, day close, today's totals, EFRIS, tax reports. Export and Pay work in every state (GE §4.5 clause 10).
- **NC-7** "Keep trading today": on the lock screen, once per billing cycle, tapped by the Owner or a Manager; the Owner is told at once. It lasts until that business day is closed, not 24 clock hours, so it cannot run out mid-service [P; W8 said 24 hours].
- **NC-8** The licence lease. Every enrolled device holds a signed licence valid for 14 days and renews it at every contact. It carries the Business state, the lock date and the plan's entitlements, so a device that was offline when the state changed still applies it at its own next open day. Lease 7 days old: support calls. 12 days: critical. Expired: no new day opens; a running day and its open bills finish (W8 §4.3, §5.2). It is not the rights lease of `04` (the business day's end plus 6 hours, V3-27). The first licence and every enrolment need one online contact (GB §7.3).
- **NC-9** State belongs to the Business. No branch is locked alone for a group debt. Pause is per branch.

### 4. Invoices, payments, withholding and reminders
| Rule | Detail |
|---|---|
| NC-10 Who and what | The Business is billed; the invoice is addressed to the legal entity the Owner names as payer (changing plan or payer is an owner-only act, O5), one line per branch. Monthly in advance on the 1st, or prepaid for 12 or 36 months. Due 7 days from issue. An added branch is charged pro rata to the day; a removed one stops at period end [P W8 §4.4] |
| NC-11 EFRIS | Nimbus is in designated sector 8 ("Information Technology and Communication") and must issue every invoice through EFRIS whatever its VAT status [V GC §8; V W8 §1.4]. A client cannot deduct the fee without it [V GC §8]. An invoice is sent only once it carries its fiscal number. Route [P]: the system-to-system link built in P4, with Nimbus as the taxpayer |
| NC-12 VAT | 18 % as a separate line once Nimbus passes UGX 300 million a year or UGX 75 million in three months [V GC §0]. Both invoice forms are built. Recurring revenue and every ratio are before VAT (V3-3) |
| NC-13 Withholding | A client that is a designated agent holds back 6 % once payments pass UGX 1 million [V GC §3.1, §3.4]. The invoice is settled when cash plus certificate value equals the total; the 6 % sits as a tax credit with its certificate number. Chase the certificate, not the money. W8 could not tell whether the 2026 "software is a royalty" change added 6 % for every payer; GC §3.4 settled it: that change hits payments to non-residents (15 %, a cost to Nimbus on foreign tools). Whether a client may treat the fee as a professional fee is UNKNOWN (adviser question T14) |
| NC-14 Ways to pay | A pay prompt on the due date that the owner approves with a PIN (MTN, Airtel); Nimbus's merchant code with the invoice number; bank transfer; card on file through Pesapal (Visa and Mastercard only) [V GC §8]; cash at the Nimbus office or bank only. True auto-debit by mobile money: the call exists in MTN's API, its availability in Uganda is UNKNOWN [V GC §8] |
| NC-15 Recording and matching | Match by reference, then by payer number on file, else Unmatched with suggestions by amount; a person confirms and the number is saved. Oldest invoice first; part payments allowed. Cash and cheque: recorded by one person, confirmed by a second. A receipt goes out the moment a payment is matched |
| NC-16 Corrections | Credit notes only, through EFRIS. An invoice in dispute freezes its own reminders and lock dates; a founder answers within 5 working days |
| NC-17 Prices | One published price list with versions. Discounts only from the ladder, prepay, or a founder's logged reason with an end date. One change a year at most, 30 days' notice, capped at 10 %; prepaid terms keep their price (GF §9 row 16) |

Reminders [P W8 §4.5] go to the Owner and the billing contact only, never between 16:00 and 02:00 on a trading day. Until a message gateway is chosen they are email and in-app; SMS and WhatsApp follow (GG row 52).

| Day | Channel | What it says |
|---|---|---|
| −7, −1 and 0 | Email; short message; pay prompt on the day | The invoice number, amount, due date and pay link; "Approve the prompt on your phone, or pay here" |
| +3 | In-app banner, message | "We have not received it. If you have paid, reply with the reference and we will match it today" |
| +7 | A founder phones, then a message | "7 days overdue. Nothing changes on your tills" |
| +12 and +15 | Message, email, in-app (owner and manager) | "On [date], older reports and adding staff or devices pause. Selling is not affected", then "Some back-office features are paused" |
| +25 | A founder phones, message, email | "From [date], after that night's close, a new business day will not open. Tonight is not affected" |
| +30 | Lock screen at open day | "Suspended for non-payment: UGX [amount]. Pay now, or Keep trading today (one use). Your data is safe" |
| +45 and +60 | Email | "Your data is kept until [date]; sign in to export or pay", then "closed; export until [date]" |

### 5. The co-founder's 25 questions and the 30 measures of the first version
Each measure is one entry in the measure registry (V3-6) and opens its rows. Q1 to Q25 are the questions. Paths are counted on a phone from Home (bottom bar: Home · Venues · Money · Health · More); a chip shows only when its count is above zero. **NC-18** Any share across venues or Businesses carries `floorForPercent: 20`: below 20 it prints "n of m" (W8 §0 item 10; skill rule D29). Money is UGX before VAT (net sales before VAT carries the label "net sales ex VAT"). Only Businesses of type "client" count. The other 35 questions and 68 measures are in W8 §2 and §3. Q25, "What has happened at this venue lately?", has no measure: it is the last five timeline entries, at Search › venue. `nc.linked_share` (the "linked share" of `06`, which W8 called mapping rate: drink sales on items linked to the master catalogue ÷ drink sales, target 95 % [P W7 §4.4]) and the other data-coverage measures belong to `06` and show on the Data screen.

| No. | Measure id | Formula | Source | Question it answers | Two-tap path |
|---|---|---|---|---|---|
| 1 | `nc.mrr` | Sum of monthly-normalised plan prices of Businesses in Live or Past due; an annual plan counts one twelfth; set-up and event fees left out [V W8 §1.1] | Subscription | Q1 What is our recurring revenue, and how did it move? | Home (hero) › range pill |
| 2 | `nc.mrr_net_new` | New + expansion + reactivation − contraction − churned, in the period | Subscription, lifecycle entries | Q1, the movement | Home › hero opens its rows |
| 3 | `nc.collected` | Payments received and matched this month, against invoices issued this month, by method | Payment, Invoice | Q2 What did we collect this month? Q3 Who has paid up? | Home › lens Collected; Money › Paid |
| 4 | `nc.outstanding` | Unpaid invoice balances, less withholding certificates received | Invoice, Payment, withholding entry | Q4 Who has not paid, and how old is the debt? | Money › Overdue |
| 5 | `nc.overdue_age` | Outstanding past due, in bands 1 to 14, 15 to 29, 30 to 59, 60+ days | Invoice | Q4, the age bands | Money › Overdue (header) |
| 6 | `nc.due_soon` | Invoices due in 7 days; prepaid terms renewing in 60 days | Invoice, Subscription | Q5 What falls due this week, and which annual plans renew soon? | Money › Due soon |
| 7 | `nc.unmatched` | Payments with no invoice link: count, UGX, oldest age | Payment | Q6 Which payments arrived with no invoice to match? | Money › Unmatched |
| 8 | `nc.wht_held` | Withholding deducted by clients, by certificate state | Withholding entry | Q7 Who paid short because of withholding tax? | Money › Withholding |
| 9 | `nc.efris_ours` | Our invoices with a fiscal number, of invoices issued | Invoice | Q8 Which of our invoices has no EFRIS number? | Money › Invoices |
| 10 | `nc.venues_state` | Venues per lifecycle state; "live" is Live or Past due | Business, Branch | Q9 How many venues are live, and how many are trading now? | Home › lens Venues |
| 11 | `nc.trading_now` | Venues with a business day open now, of live venues | Day-open entries | Q9, trading now | Home (under the hero) |
| 12 | `nc.health_score` | 0 to 100: sales trend 30, trading habit 20, payment 20, device health 10, owner sign-ins 10, support load 10 (W8 §11.2) | Several | Feeds Q10 | Venues › row |
| 13 | `nc.needs_call` | Venues with a score under 40, with their two weakest parts | `nc.health_score` | Q10 Which venue needs a call today, and why? | Home › Today "Needs a call" |
| 14 | `nc.quiet` | No sales on 3 or more expected trading days of the last 7 | Usage day, usual hours | Q11 Which venues went quiet? | Venues › Quiet |
| 15 | `nc.onboarding_progress` | Checklist items ticked of 20; days on the current step | Onboarding project | Q12 Which onboardings are stuck, and where? | Venues › Onboarding |
| 16 | `nc.time_to_live` | Median days from signed to first day close | Lifecycle entries | Not one of the 25 | Venues › Onboarding (header) |
| 17 | `nc.sales_recorded` | Net sales before VAT on paid bills, all venues. Nimbus records tenders; it does not move the money (W8 §9 item 2) | Usage day | Q13 Which venue rang the most sales this week? | Home (second list) |
| 18 | `nc.sales_trend` | A venue's last 7 days ÷ its own 4-week weekly average − 1 | Usage day | Q14 Who grew or shrank most against their own average? | Home › sort by change |
| 19 | `nc.orders` | Orders sent per venue per day; rank over 7 days | Usage day | Q15 Who are the high users? | Venues › Top (toggle Orders) |
| 20 | `nc.day_close_on_time` | Days closed by the cut-off hour plus 1 hour, of trading days, last 7 | Day-close entries | Q16 Who skipped day close this week? | Health › Day close |
| 21 | `nc.active_devices` | Devices heard in 7 days, against the plan's allowance | Device | Not one of the 25 | Venues › row |
| 22 | `nc.devices_online` | Devices heard in the last 2 minutes, of devices at venues with an open day | Heartbeat | Q17 Which devices are offline right now? | Home › Today "Offline now" |
| 23 | `nc.sync_lag` | Age of the oldest unsent command per device; worst per venue | Heartbeat | Q18 Which devices hold sales not yet sent? | Health › Sync |
| 24 | `nc.failed_prints` | Failed print jobs today per printer; minutes offline | Heartbeat, print log | Q19 Which printers are failing? | Health › Printers |
| 25 | `nc.uptime` | Minutes the cloud answered ÷ minutes in 30 days; the same for trading hours | Probe | Q20 Is the platform up? | Health (hero) |
| 26 | `nc.efris_backlog` | Venue receipts not yet submitted: count, oldest age | EFRIS queue (P4) | Q21 Which venues have EFRIS receipts stuck? | Health › EFRIS |
| 27 | `nc.lease_age` | Days since each venue's newest lease renewal | Licence lease | Not one of the 25 | Health › Lease |
| 28 | `nc.backup_age` | Hours since the last good backup; days since the last restore test | Backup log | Q22 When was the last backup, and was a restore tested? | Health › Backups |
| 29 | `nc.tickets_open` | Tickets not resolved; oldest wait; median first answer | Ticket | Q23 Which tickets are waiting for us? | Home › Today "Tickets waiting" |
| 30 | `nc.access_sessions` | View and act sessions in 7 days: count, minutes, by Nimbus person | Access session | Q24 Who from Nimbus looked inside a venue, and why? | More › Audit |

### 6. Health
Each device sends a heartbeat every 30 seconds while the app is open, to the hub where there is one, else to the cloud (GB §7.4; W8 proposed 60 seconds). It carries app version, unsent count, oldest unsent, clock offset, storage state, printer status and the role signed in, never the person's name. Device colours follow GB §7.4 (clock offset amber over 2 minutes, red over 15; W8 said 10). **NC-19** "Offline" is judged only while that venue's business day is open: a bar that is dark at 05:00 is closed, not broken [V W8 §0 item 7, after Toast's 3-minute ping]. Platform signals: cloud error rate and speed, uptime probe, EFRIS and mobile-money links, message gateway, backup age. Every alert has an owner, a state (new, acknowledged, resolved) and one plain line, and writes to the venue's timeline. Repeats for one venue fold into one. The phone rings only for critical.

| Signal | Warn | Critical | Told |
|---|---|---|---|
| Whole venue dark in an open day | No device heard for 5 min | 15 min | On-call phone; venue timeline |
| One device dark, others fine | 2 min: amber on the venue's Devices row | 10 min: `DEVICE_DOWN` | Supervisor in-app; Nimbus Health queue |
| Oldest unsent command | 2 min (`09` G.6; W8 said 5) | 30 min, or over 200 queued | On-call at critical |
| Kitchen or bar printer | 3 failed jobs in a row | Offline 5 min in an open day | Venue manager in-app; Health queue |
| Cloud errors over 5 min | Over 1 % | Over 5 % | On-call |
| Day not closed | Cut-off hour plus 1 hour (GG row 15; W8 fixed 06:00) | Two days running | Venue owner; Health queue |
| Did not open, or sales fell | 90 min after the usual time; a week under 50 % of own 4-week average | Three expected days, or two weeks, running | Support: "Needs a call" |
| EFRIS backlog | 5 or more pending over 1 hour; a manual receipt at 12 hours | A manual receipt at 20 hours of its 24; a held document at day 4 of 5 (the clocks of `02` alert 12) | Venue manager; Health queue |
| Backup | Older than 26 hours | Older than 50 hours, or restore test older than 90 days | Founders |

### 7. Support
| Tool | Rule |
|---|---|
| NC-20 Totals by default | The console's own database role can read one table family: daily totals per Business. It has no grant on bills, payments, guests, staff or audit tables (GE §5 rule 2). For a sole trader the totals are a person's data, so the contract and the notice name them (GE §9 row 9) |
| NC-21 View as the venue | Needs a grant made inside the POS by the Owner or a Manager with a strong sign-in, or a one-time code read over the phone. Grant 24 hours at most; each session 2 hours at most; a read-only transaction; a reason and a ticket number first [V W8 §1.3, the Tines model; GE §5 rules 3, 4, 8] |
| NC-22 Visible to the venue | A bar on both sides ("Viewing Tapas Downtown, read-only, 01:42 left"; "Nimbus support is viewing now"). The Owner gets a notice at the start and can end it with one tap. Every read writes an access entry into the venue's own audit stream in the same transaction. The POS has **Settings › Nimbus access**: live now, history, who, why, how long, what was opened |
| NC-23 Act for the venue | A separate, rarer grant for named areas (menu, printers, floor plan). Never payments, voids, refunds, cash counts, stock adjustments, PINs or rights. Two menu change requests a month are included (GF §9 row 12) |
| NC-24 Emergency | No grant can be had and service is down: two Nimbus people, 30 minutes, the Owner told at once by SMS, a review the next working day |
| NC-25 Remote config and releases | Config: technical settings only (printer routes, receipt footer, flags), with before and after, a reason, a version, one-tap rollback, shown to the venue; a tax flag waits for the venue's own confirmation (GE T91); prices and menu belong to the venue. Releases: rings (demo, 2 or 3 pilot venues, a quarter, all); a device takes a version only at sign-in or open day, never inside an order; a version floor forces it at the next open day; none from Friday 16:00 to Monday 06:00 or on public holidays, except fixes |
| NC-26 Never | No Nimbus role takes, voids, refunds or edits a payment, changes a cash count or edits a closed day. PINs are never shown or set; the console can only send the Owner a reset link. No copy of production data leaves production; a rehearsal that needs real data runs on a copy inside the production boundary, under the same access rules, deleted after (`04` scenario 30). Console exports are totals only |

### 8. The screens
Phone: a bottom bar with five places; More holds the last seven. Laptop: all twelve in a top bar and an 8 + 4 column split. One hero number and at most one filled button a screen. The console is a separate system with its own address and token issuer (GE §5 rule 12). Who sees what follows §9: Money needs Billing or Founder; Data and Catalogue need Data analyst or Founder; Team and Audit need Founder. It adds these to the POS, each one or two taps from the role's home: Owner › **Billing** (plan, devices, invoices, Pay, receipts); **Settings › Nimbus access**; the **lock screen** at open day; Manager › **Set-up checklist** and **Import**; **Get help** (sends venue, device, screen, version and last error; works offline); the **Training mode** banner.

| Screen | Taps from Home | Hero · content | Main action | Phone · laptop |
|---|---|---|---|---|
| Home | 0 | **The title answers**: "9 venues are live. Copper Pot is 16 days late." Lead card: collected this month, of billed, against the same day last month; **the wall of venues** by month (Collected, Our revenue, Venues); what a venue pays, a year at this rate, new this year. **Not paid**, worst first, with "Call Sarah". Tiles: venues live, this month's invoices, sold at our venues, what we earn as a share of it. **Which venue is at risk**: does it pay, does it sell, is it online. **Every device** as a dot. **Month by month**: twelve months of the seven figures that matter | Call the owner who is latest | No second row of names: the bottom bar has them · 8 + 4, then 7 + 5 |
| Venues | 1 | Live venues · chips: Needs a call, Quiet, Onboarding, Leads, Trials, Paused, Churned, Top · rows: venue, Business, state, 7-day sales, health score, one flag at most | Add a venue | Rows of two lines · more columns, the go-live calendar, CSV of totals |
| One venue | 2 (Venues › row, or Search) | Sales recorded, 7 days · state and plan · "Actions required" · tiles Billing, Health, Usage, Support · last five timeline entries · tabs | Call the owner | Tabs scroll · tabs in a row |
| Money | 1 | Collected this month, of billed · next run · ageing bar · chips: Overdue, Due soon, Paid, Unmatched, Withholding, Invoices, Plans | Record a payment | Same · more columns |
| Health | 1 | Uptime, 30 days, with a status word · venues and devices online of open · chips only for failing checks | Declare an incident | Same |
| Usage | 2 (More › Usage) | Orders this week · features least used first as "n of m venues" · active staff and devices · trading heat map by hour and weekday (the safe window for releases) | none | Heat map scrolls inside its card · full |
| Data | 2 | Venues sharing, of live · linked share · thin cells (must be 0) · freshness. Detail in `06` | Export a data cut (totals only; wider needs two people) | Read only · full |
| Catalogue | 2 | Suggestion queue, ranked by the sales behind each item · master list · likely duplicates; unlinked items the venue has not suggested show as a count and a value only. Detail in `06` | Decide next item | Queue only · full editor |
| Releases | 2 | Devices on the latest version · release card: ring, errors before and after, Halt, Roll back · flags with owner and expiry | Promote to next ring | Halt and Roll back only · full |
| Support | 2 | Median first answer · waiting list, oldest first, with the venue's health beside it · open grants · loaners out | New ticket | Same |
| Team and rights | 2 | People with console access · role, last sign-in, rights unused for 90 days · partners and their scope · leaver checklist · last restore drill | Invite a person | Read only · full |
| Audit | 2 | Entries this week · append-only list: who, what, which venue, when, reason · filters | Export | Same · more filters |

### 9. Nimbus staff rights
Nimbus staff belong to no Business. Keys keep the built colon naming (V3-8): the 8 built `ops:*` keys, `support:*` and `dev:admins` go to console roles; `billing:*` read and pay go to the venue's Owner (D1 proposal 4). New keys [P] include `ops:payment:record`, `ops:payment:confirm`, `ops:credit:issue`, `ops:grace:extend`, `ops:suspend:confirm`, `ops:incident:declare`, `ops:config:push`, `ops:release:promote`, `ops:data:export`, `ops:team:write`, `support:access:request`, `support:access:emergency`; on the venue side `support:grant:give` and `billing:keep-trading`. **NC-27** Two people for: emergency access, confirming a suspension, deleting a Business, changing console roles or audit settings, changing the bank details on invoices, opening the production database (GE §5 rule 10). **NC-28** Sign-in by passkey on a managed device; founders and engineers with production access use a hardware key; 30 idle minutes, 8 hours at most (V3-9; GE §3.2). A leaver loses console, hosting, repository and gateways the same day from one checklist.

| Role | May | May not |
|---|---|---|
| Founder | Everything below; lift a suspension; extend grace; change team rights (two founders) | Anything in NC-26; edit or delete an audit entry |
| Support | See totals; ask for view-as; push config; tickets | Billing; releases; data |
| Billing | Record and confirm payments; credit notes; propose grace | View-as; config |
| Engineer | See totals; ask for view-as; config, flags, releases | Billing; data |
| Data analyst | Grouped figures and the catalogue; no venue names unless the venue's level allows | Venue-level rows; exports under the floor in `06` |
| Sales | Own leads and demo copies | Any live venue's figures |
| Reseller (outside) | Own venues' state and onboarding | Other partners' venues (the answer is "not found"); view-as; money of others |

### 10. The look
The owner asked for "Robinhood" and "no junk lines". Robinhood's own pattern is few numbers a page [V W8 §1.6], so depth replaces density. Follow `skills/dashboard-craft.SKILL.md`, section "Vendor console, in the calm trading-app manner"; only mechanisms are copied.

1. One lead number on the navy card and the wall of venues under it (redrawn on the evening of 26 Dec 2026; the first version's thin line was called boring by Moses). Everything else is a card with its own small picture, or one tap down.
2. Three words in the lead card choose the figure (Collected, Our revenue, Venues); the wall, the number and the comparison change together.
3. A change line under the hero: arrow, signed amount, the period in words. Colour follows `upIsGood` (overdue going up is bad) and never stands alone.
4. No number rolls or counts: the value swaps in one frame (skill D74). W8 rule 11 proposed rolling digits; the house ban wins.
5. White and neutral surfaces, one navy lead card, the blue ramp for money that came in, gold for late, red only for not paid, no card shadows. No gradient, glass or glow. Light theme only (O7).
6. A row or chip with a zero count does not render. No ids, codes or JSON on a default view. An error names the venue, the cause and the next step. Every figure opens its rows, carries "as at", and says how complete it is ("6 of 7 venues · last seen 21:42", V3-17).
7. **NC-29** The first drawings are withdrawn and the console is the one in `design/dashboards/`. It passes the same `check.js`; the set it belongs to was rated 8.5 by the last five fresh readers (`02`, Still unverified 6). New measures it uses: `nc.take_rate` (our revenue without VAT ÷ sales recorded at our venues), `nc.collected_same_day` (this month against last month by the same day), `nc.risk` (three signs: days overdue, sales on last week, devices online; shown as signs, never as one blended score).

**Who is told what.** Reminders: §4. Alerts: the last column of §6. Access: the Owner in-app at the start and end of a session, by SMS for emergency access. A payment matched: a receipt at once to the Owner and billing contact. An incident over 15 minutes in trading hours: owners and managers of affected venues, on the status page, an in-app banner and one message at the start and one at the end. Founders: a five-line digest on Monday morning by email.

## The market
### 11. Who a Kampala venue can actually buy from
Reference venue [assumption, GF §2.1]: 60 tables, 25 staff logins, 9 order devices, 2 screens, 4 printers. USD 1 = UGX 4,300 [2H GF, assumption A1]; this is the one exchange rate the set uses (`08` EG-48 works its message costs at it). Hardware for any option is about UGX 16.66 million, or far less if reused (GF §2.2). Toast and Square are not sold in Uganda [PK GF §1.4].

| Option | Price unit | Software, year one, reference venue | Missing or unknown | Grade |
|---|---|---|---|---|
| Oracle Simphony through Pesapal | Not public | UNKNOWN | Everything on price. Pesapal claims a 24/7 desk and "over 300 restaurants" on its payment network; its Sabi terminal opens and closes checks on Oracle POS | [V GF §1.1] |
| SambaPOS V5 Pro, on a Windows PC | Once, plus yearly add-ons per device | USD 339 + (6 × 67) + (2 × 69) = USD 879 = UGX 3,779,700; year two UGX 2,322,000 | Installer's fee, EFRIS and mobile money UNKNOWN; no multi-branch found | [V] licence, [2H] add-ons, GF §2.3 |
| Odoo Standard through a Kampala partner | Per user per month | 5 × 16.90 × 12 = USD 1,014 = UGX 4,360,200 | Partner project fee UNKNOWN and usually larger than the licence | [2H GF §2.3] |
| Moneta Pay Enterprise (Nairobi) | Per venue per month, terminals unlimited | 97 × 12 = USD 1,164 = UGX 5,005,200 | Installation charged apart; support in Kenya; no Ugandan venue named | [V GF §2.3] |
| Evia RMS Professional (Uganda) | Per month | 99 × 12 = USD 1,188 = UGX 5,108,400 | Version 0.0.17; EFRIS and offline not stated | [V GF §2.3] |
| Loyverse with all add-ons | Per store per month | 57 × 12 = USD 684 = UGX 2,941,200 | No EFRIS or mobile money found | [V GF §2.3] |
| A shop till: UgaPOS Premium, or POSPro entry tier | Per location per year; per month | UGX 1,800,000 + 150,000 on-site day = 1,950,000; 50,000 × 12 = 600,000 | No table service described; POSPro's listing says restaurant POS is not supported | [V GF §2.3] |
| A spreadsheet or a book | None | 0 | The cost is loss, not price | none |

| WeafPOS Desktop (Kampala) | Per year | UGX 750,000 | EFRIS built in, works offline, restaurant edition; mobile money matching not stated | [V Y1 §1, 31 Dec 2026] |
| KwikServe (Kampala) | First year; then per year | UGX 1,200,000 to 1,500,000; then 600,000 | See Y1 | [V Y1 §1] |
| SimuPOS (Kampala) | First year; then per year | UGX 850,000 to 2,500,000; then 600,000 to 1,500,000 | EFRIS "in development" in its own text | [V Y1 §1] |

Reading, corrected 31 Dec 2026: software a Kampala owner can buy today starts at **UGX 750,000 a year**, with the tax receipts in it, and runs to UGX 5 million. The first reading (2 to 5 million, GF §2.4) had missed the makers in Kampala. Our placeholder prices are two to seven times the cheapest of them, so the price must rest on what they do not do: theft found, stock that matches, the owner's phone, the books. No seller found claims all five of table service, offline, mobile money, EFRIS and a public Uganda price (GF §1.5); WeafPOS claims four. Pesapal is both the top-end rival and the likeliest card partner (O10).

### 12. What buyers ask first
The one Ugandan buyer's guide found is a vendor's own; it weights the choice as below [V GF §0 item 5]. EFRIS is not in it but is a gate: two makers in Kampala now state it in public, WeafPOS as built in and SimuPOS as coming (Y1 §1; GF §10 item 3 had found none). No page read raises data ownership [UNKNOWN as a buyer concern]; a one-line export promise costs nothing.

| Topic | Weight | What Nimbus must show |
|---|---|---|
| Offline | 25 % | Pull the router cable in the demo: orders, tickets and bills continue, then sync |
| Payment integration | 20 % | Say plainly what is prompted and confirmed, and what is recorded by reference only |
| Ease; price | 15 % each | Hours by role (§15) and a trainer on the floor on night one; one page with monthly, set-up, hardware list and what is free |
| Support; reports | 10 % each | Named hours that cover a bar's close and a number a person answers; the owner's phone view and the morning message |
| Multi-branch; security | 3 % and 2 % | The Group plan; the export promise |

### 13. Pricing proposal: placeholders only (O8)
Every figure is [P] from GF §5. No price is shown to anyone until Moses decides.

| Plan | Order devices included | Per branch per month | Reference venue, year one, paid monthly | With set-up fee |
|---|---|---|---|---|
| Service | 6 | UGX 250,000 | (250,000 + 3 × 20,000) × 12 = 3,720,000 | 5,220,000 |
| Control | 12 | UGX 450,000 | 450,000 × 12 = 5,400,000 | 7,900,000 |
| Group | 12 per branch | Control, plus UGX 300,000 per group | For three branches: 3 × 450,000 + 300,000 = 1,650,000 a month | Each further branch: set-up 1,500,000 |

| Assumption or case | Value | Arithmetic or result |
|---|---|---|
| A1 Team of six, a month | Two founders at 4,000,000; lead 2,500,000; two trainers at 1,500,000; one developer 4,000,000; employer NSSF 10 % [PK] 1,750,000; hosting and messages 3,000,000; office and transport 2,500,000; accounting, legal, insurance 1,000,000; night on-call 750,000 | UGX 26,500,000 |
| A2 Plan mix | 40 % Service, 50 % Control, 10 % in groups of three | (0.4 × 250,000) + (0.5 × 450,000) + (0.1 × 550,000) = 380,000 |
| A3 Extra devices | UGX 20,000 a venue on average | 400,000 |
| A4 Prepay | Half the venues prepay at 16.7 % off | 400,000 × (1 − 0.5 × 0.1667) = 366,660 |
| A5 Never collected | 5 % | 348,327 |
| A6 Collection charges | 2.5 % (a contracted MTN merchant pays 0 to 2.5 % [V GC §0]; aggregator fees UNKNOWN) | 339,619, rounded to 340,000 |
| A7 Cost to serve | UGX 20,000 a venue for hosting, messages and EFRIS calls | Contribution 320,000 a venue a month |
| A8 Set-up cost | UGX 12,000 a loaded hour, UGX 25,000 a trip; 82.5 hours and 8 trips (Service), 115.5 hours and 11 trips (Control) | 1,190,000 and 1,661,000; the fees leave 310,000 and 839,000 |
| A9 Pace | One go-live a week; 3 to 4 a month (GF §6.6) | 21 to 28 months to the base case, before any churn |
| Break-even, base | 26,500,000 ÷ 320,000 | 83 paying venues |
| Founders take no pay | 17,700,000 ÷ 320,000 | 56 |
| Prices at the Kenyan level (contribution 180,000) | 26,500,000 ÷ 180,000 | 148 |
| Base, while 3.5 go-lives a month pay an average 2,000,000 set-up fee | (26,500,000 − 7,000,000) ÷ 320,000 | 61 |

Also proposed: screens and printers free; extra order devices UGX 20,000 each; a group ladder of 10 % off branch fees at 5 to 9 branches and 15 % at 10 or more; prepay 10 months for 12, or 30 for 36 with the price locked (the answer to "SambaPOS was once-off"); an event day UGX 300,000 flat; set-up UGX 1,500,000 (Service) and 2,500,000 (Control), always charged and itemised; opting in to data sharing earns a free benchmark, never a discount (GF §5.7). Per branch, not per device, user or share of sales: a device charge taxes the handhelds that record the order before the drink is poured, and a revenue share makes a venue hide sales (GF §5.1). 83 venues at 340,000 is UGX 338.6 million a year, so Nimbus passes the VAT threshold at about break-even. If owners will not pay, the first lever is the set-up fee, not the monthly price.

### 14. Switching a venue over
| From | Comes across by export | Does not |
|---|---|---|
| SambaPOS 5 | Menu, portions, prices and barcodes to CSV through Reports › Data Export with a short SQL template [V GF §4.2]. Modifiers, recipes and tables sit in the same database [PK]; five Nimbus-written templates would cover them, untested | PINs; open bills; the floor plan (redrawn). History stays in SambaPOS |
| Simphony | Four menu CSV files; groups; employees and roles; discounts and tenders [V and 2H GF §4.3] | Passwords, PINs and fingerprints are excluded by Oracle [V]. Floor plans, open checks, recipes and stock: not found. Export rights may sit with the reseller |
| A spreadsheet | The file, cleaned into the Nimbus workbook | Modifiers (usually none); open tabs |
| Paper | A photograph of the menu, keyed in | Everything else: a supervised first count is the start |

| Day | Step | Who |
|---|---|---|
| −21 and −20 | Survey: present system, devices to reuse, network, printers, EFRIS status, count of open credit. Contract set signed, set-up fee paid, go-live fixed | Nimbus lead, owner, manager |
| −18 to −8 | Menu and prices imported and signed by the manager; floor, stations and printers set; a test print per station | Nimbus, manager |
| −14 to −5 | Recipes for the top 80 % of sales by value (Control); the rest inside 30 days | Store keeper |
| −5 to −2 | Training by role on the demo venue, then on the venue's own menu in training mode; new PINs issued. Dress rehearsal: 10 scripted orders, a split bill, a void, a mobile-money payment, an EFRIS receipt, a day close | Trainer, all |
| Night of −1 | Old system closed, final reports and a backup taken. Opening stock counted blind by two people per store and signed | Manager, store keeper, one Nimbus person |
| 0, before open | Each unpaid tab keyed as an opening balance on a named tab with the old bill number; the total must equal the old unpaid list | Cashier, manager |
| 0 | Go-live. Two Nimbus people on site, open to close. Old system on one PC, read-only | Nimbus |
| 0 to 7 | No double keying. The cashier keeps a paper tally per shift and the manager compares it with the till report. Nimbus on site at peak on days 1, 2 and the first Friday and Saturday | Cashier, manager, Nimbus |
| 7 and 14 | Second count and the first variance report; sign-off; old system retired; billing starts | Store keeper, owner |

- **NC-30** The import workbook has six sheets (items, modifiers, stock items, recipes, staff with no PINs, tables). It runs as a preview first, shows row and reason for each fault, saves nothing until the manager confirms, and each import is one reversible batch (GF §4.4).
- **NC-31** Limits on a switch: no go-live on a Thursday, Friday, Saturday or the day before a public holiday; one go-live a week; no Nimbus for stock only while another POS takes the orders (GF §9 row 7); no venue-specific versions (row 11).
- **NC-32** Rollback trigger, signed beforehand: orders or bills fail on two or more stations for 15 minutes and Nimbus's people on site cannot fix it. The fallback is numbered paper dockets keyed in after close, never the old POS mid-service. Only if the fault is not fixed by the next opening does the venue reopen on the old system. Point of no return: the day-7 count.

### 15. Training hours and the go-live checklist
| | Waiter | Cashier | Bartender | Kitchen | Supervisor | Manager | Store keeper | Accountant | Owner |
|---|---|---|---|---|---|---|---|---|---|
| Hours per learner | 2 | 3 | 2 | 1 | 4 | 6 | 6 | 3 | 1.5 |
| Group size | 6 | 3 | 3 | 3 | 2 | 1 to 2 | 1 to 2 | 1 | 1 |

Content by role is in GF §4.7 (a cashier learns payments, mobile-money confirm, the EFRIS receipt and the till; a supervisor learns approvals, voids and what to do offline). For the reference venue: 66.5 learner-hours and 30.5 trainer-hours, about four working days for one trainer [P]. Toast's staff training is one 60-minute session [V GF §4.7]. Go-live checklist, held as a screen that blocks go-live until all 20 are ticked [P GF §4.8]: (1) price list signed; (2) every item has a station or "none"; (3) test ticket at every printer; (4) each device named and enrolled; (5) offline test passed with the router unplugged for 10 minutes; (6) EFRIS test receipt verified; (7) mobile-money test payment of UGX 500 matched; (8) every staff member has signed in once; (9) void, discount and refund limits set; (10) opening count posted and signed; (11) open tabs keyed and total agreed; (12) old system backed up off the PC; (13) paper docket pads at each station; (14) two spare paper rolls per printer; (15) UPS on the router and charging points; (16) support number on a sticker at each station; (17) rollback trigger signed; (18) owner's phone view working; (19) day close rehearsed; (20) contract set signed and set-up fee paid. OPEN (pass 3, GAPS G-88): "tills off the guest Wi-Fi" (GE §12 item 10; GB §4.3) is in none of the 20 items, and a network printer prints for anyone on its network. The planner adds it, with the kit of `09` G.9.

### 16. The support model for a bar's hours
| Level | Meaning | Answer | Workaround | On site (Kampala, Wakiso, Entebbe) |
|---|---|---|---|---|
| S1 | Orders or bills fail on two or more stations, or the whole venue | 5 minutes by phone | 30 minutes | Within 90 minutes in cover hours |
| S2 | One station or printer down; pay prompt failing; EFRIS queue stuck | 15 minutes | 4 hours | Next day if still open |
| S3 | A report looks wrong; a set-up change; a how-to | 2 hours in day hours | Next business day | No |
| S4 | A request or idea | 1 business day | none | No |

Hours [P GF §6.1]: desks 09:00 to 18:00 every day; one named person on call from 18:00 to 03:00, and to 05:00 on Friday and Saturday, with a second as back-up (67 hours a week across four people); after that the S1 line rings the on-call founder. Channels: one phone line on a sticker at every station; one shared WhatsApp Business number where every chat becomes a ticket; "Get help" in the POS; email for accountants. Promise: the cloud answers 99.5 % of trading hours in a month (2.25 hours allowed for a venue trading 15 hours a day); selling does not depend on it. Credit: 5 % of the month's fee per missed S1 target, capped at 25 %, never cash. A loaner pool of 2 printers and 2 handhelds (UGX 2,280,000 once) saves a Friday night. The status page is public, hosted with a different provider from production, and lists Ordering, Kitchen screens, Printing, Payments, EFRIS, Reports, Console, plus MTN and Airtel as outside services (GE §7; GF §6.4).

### 17. The contract set
| Document | Must cover |
|---|---|
| Order form | Legal name, TIN, branches, plan, devices, price, set-up fee, start date, billing contact, one named holder, term |
| Terms of service, with service levels | Fees, due dates, the late-payment steps and the "never during an open day" rule; price changes; pause; ending; that Nimbus may see totals; §16; liability cap; Uganda law |
| Data processing agreement, with support access consent | A contract that binds the processor to confidentiality and security is required (Act s.21 [V GC §9.2]). The two reports disagree on its form: GC §9.2 notes that the Act does not say "in writing"; GE §4.5 reads the Act as asking for a written contract. Do it in writing. It covers: Nimbus as processor; the access rules of §7 word for word; sub-processors and hosting country; breach notice within 24 hours; deletion and return; a 90-day run-off and full export if Nimbus stops trading (GE §4.5) |
| Data-sharing choice | The three levels of V3-18, asked plainly and never pre-ticked (O9); detail in `06`. GF wrote four levels; `06` rules |
| Hardware terms | Tested list; warranty sits with the supplier; loaner free for 7 days, then UGX 10,000 a day |
| Onboarding statement of work | Dates, what each side supplies, the checklist, the rollback trigger, sign-off, the refund rule |
| Reseller agreement | No exclusivity; a registered lead is protected for 90 days; 20 % of subscription for 12 months, paid after Nimbus is paid; all money to Nimbus's own bank and mobile-money numbers only |

## Connection table
| Record | Born | Stored | Changes | Shows | Counted | Told | May see and do | Corrected | Leaves |
|---|---|---|---|---|---|---|---|---|---|
| Business state | Timer or a founder's act | Lifecycle entry | What opens at the next open day; recurring revenue | Venues, one venue, POS banner or lock screen | `nc.venues_state`, `nc.mrr` | Owner, billing contact | Founder; two people to suspend | A new entry with a reason; never an edit | Archived 180 days after churn |
| Invoice | Billing run on the 1st, or a mid-cycle change | Invoice, with fiscal number | Outstanding; reminder dates | Money; Owner › Billing | `nc.outstanding`, `nc.efris_ours` | Owner, billing contact | Billing, Founder; Owner reads | Credit note through EFRIS | Kept 5 years after the tax period |
| Payment and withholding entry | Pay prompt, merchant code, bank, cash at the office; a client paying short | Payment; withholding entry | Invoice state; lock dates; receipt | Money › Paid, Unmatched, Withholding; venue timeline | `nc.collected`, `nc.unmatched`, `nc.wht_held` | Owner on match; Billing while a certificate is awaited | Billing records; a second confirms cash | Unmatch and rematch, logged; certificate number added | With its invoice; the credit is claimed against income tax |
| Licence lease | Any contact with the cloud or hub | On the device, signed; a copy in the cloud | Whether a new day opens | Health › Lease; the device row | `nc.lease_age` | Support at 7 days | Nobody edits it | Reissued at the next contact | Expires at 14 days; wiped on revoke |
| Heartbeat and usage day | Device every 30 s; roll-up at day close | Device row; usage day | Alerts; health score | Health; Venues; the venue's Devices screen | `nc.devices_online`, `nc.orders`, `nc.sales_recorded` | On-call; supervisor | Console roles read totals | Recomputed from entries; late arrivals marked | Device logs 13 months (GE §4.4) |
| Access grant and session | Owner or Manager in the POS; a Nimbus person asks | Grant, session, access entry in the venue's audit | What the support role can read | Support; Audit; Settings › Nimbus access | `nc.access_sessions` | Owner at start and end | Support, Engineer, Founder ask; Owner ends | Never edited; ended early | 3 years (GE §4.4) |
| Onboarding project | Order form signed | Project and checklist | The go-live gate; billing start | Venues › Onboarding; Manager › Set-up checklist | `nc.onboarding_progress`, `nc.time_to_live` | Nimbus lead when a step stalls | Nimbus lead; the manager ticks | Rolled back to Rehearsed with a cause | Closed at sign-off |

## Scenarios and the rule for each
| No. | Scenario | Rule |
|---|---|---|
| 1 | A venue paid but the payment was not matched, and day 30 arrives | NC-4 blocks the lock. If one still happens, Keep trading today covers the day and a founder lifts it next morning with an apology and a credit |
| 2 | Money arrives from a personal number with no reference | Unmatched; suggestions by amount and by numbers used before; a person confirms; the number is saved to the Business |
| 3 | A client pays 94 % and never sends the certificate | OPEN: tax adviser (T14) and Moses. Default: chase for 60 days; no lock for the 6 % alone |
| 4 | An invoice is disputed | "In dispute"; its reminders and lock dates freeze; a founder answers within 5 working days by credit note or in writing |
| 5 | A till was offline when the Business became Restricted, and comes back three days later | The lease it held carried the lock date, so it applies the state at its own next open day. Its queued sales are accepted in full; non-payment never rejects a sale |
| 6 | A venue stays offline to dodge suspension | The lease runs out at 14 days and no new day opens. Support calls at day 7 |
| 7 | A venue about to be suspended never closes its business day | OPEN: Moses. Default: a day open for more than 48 hours counts as ended for billing only; the lock applies at the next sign-in, and open bills can still be finished |
| 8 | The second person needed to confirm a suspension or emergency access is away, or has left | The act waits. It never falls to one person. Two founder-level holders must always exist; a leaver is replaced before the leaver checklist closes |
| 9 | The manager who would grant access has left and the owner is abroad | The owner reads a one-time code over the phone. Failing that, emergency access (NC-24) |
| 10 | A grant runs out in the middle of a view session | The next request is refused at the database (GE §5 rule 3). The Nimbus person asks again |
| 11 | Keep trading today is tapped at 11:00 and the bar closes at 04:00 | It lasts until that day is closed (NC-7). The next day does not open |
| 12 | Three branches on one plan are unpaid; one of them closes two months for renovation | One invoice with three lines; no branch is locked alone (NC-9). Pause per branch at 20 % for up to 3 months a year; back to Live at its first day close |
| 13 | One owner, three companies, three TINs | One Business with three legal entities; one EFRIS invoice per payer entity; the group fee on the entity the Owner names. GF proposed three separate clients; V3-2 rules |
| 14 | A branch moves to another company or TIN | A dated row on the legal entity; old invoices stay with the old entity (GG row 54; W8 proposed a new client record) |
| 15 | The venue is sold | The old owner signs a release; unpaid invoices are settled first; a new order form; all PINs reset; open grants revoked; the data-sharing level is asked again (GF §9 row 8; GE §8 row 3) |
| 16 | Two partners both claim the Business, or split and one wants a copy up to the split date | Owner-level changes freeze. Service continues. Both keep read access; every export is logged to both. Nimbus acts only on an instruction signed by both, a company resolution or a court order |
| 17 | The only owner dies or cannot act | Set-up asks for a second owner or a recovery contact. Without one: legal documents, two Nimbus people, a 7-day wait (GE §8 row 12). A sole trader with no company papers: OPEN, lawyer (O12) |
| 18 | A venue leaves and wants its data, or wants it deleted | Export always works. 180 days read-only with export (V3-34), then personal data is deleted and a statement sent. Grouped figures already published stay |
| 19 | The landlord or a bailiff locks the premises with stock and devices inside | [P] The Owner pauses the branch from a phone and revokes the devices; anything they send later is parked for the manager; billing drops to the pause fee |
| 20 | The platform is down on a Friday night | Incident declared within 5 minutes; first update within 15; updates every 30; venues keep selling on the offline path; review within 3 working days; credit per §16 |
| 21 | URA's EFRIS is down on the 1st | Our invoices wait unsent; each due date moves by the delay. Venues keep selling; one alert per venue, not per receipt |
| 22 | A release breaks printing at three venues | Halt; roll back those venues, then the ring; call each; add a print test to the release checklist |
| 23 | A tablet is stolen; a console laptop is stolen | The venue's manager revokes the tablet, or support with a grant; later sends are parked in "from a revoked device" (GB §7.5). The laptop: locked screen, encrypted disk, passkey needed again, sessions ended from a phone within the hour; the thief could at most see totals; a venue with a live grant is told (GE §8 row 6) |
| 24 | Someone phones support as "the manager"; URA, the police or a court asks for a venue's data | Support never reads figures out; call-backs go only to numbers on file. An authority is referred to the venue unless the law compels Nimbus directly: in writing, the least that answers, two founders, logged, the venue told unless forbidden |
| 25 | A go-live fails | NC-32. If Nimbus's fault is not fixed in 7 days: full refund of the set-up fee. If the venue cancels before go-live: refund less hours worked |
| 26 | The opening count takes three days and the owner wants to sell on day one | Checklist item 10 blocks go-live until the count is posted. A staged count is OPEN: `05` (GG §4 A1) |
| 27 | The owner wants the bar on Nimbus and the restaurant on the old till for a month; two years of history sit in the old till | Bar first is OPEN: Moses. Default: allowed only as a dated first phase where the bar has its own till, printer and store. History is not imported; monthly totals by item if the owner asks; charts say "since go-live" (GF §4.2). OPEN (pass 3, GAPS G-89): at the day-14 sign-off the owner's home still reads "no comparison yet", "learning" and "not set up", and nobody has proposed seeding the "usual" baseline from the old system's daily totals. Planner and owner (`02` scenario 5) |
| 28 | The premises have no internet for the first two weeks | Enrolment and the first lease need one contact (NC-8); a tethered phone on set-up day covers 14 days |
| 29 | A reseller collected a venue's money and kept it; a venue asks for a way to keep some sales out of EFRIS | The venue is not restricted if it shows proof; Nimbus recovers from the reseller and ends it. The EFRIS request is refused: no mode hides chosen sales. Training mode is the one mode that keeps a sale out of the kitchen, stock, EFRIS and reports; who may switch it on, on which device and in which hours is OPEN (`02` scenario 35; GAPS G-77) |
| 30 | A competitor signs up for a demo; a venue offers to pay for a feature only it wants | A demo copy needs a business name and a verified phone; the terms forbid use to build a rival; assume the screens are public. A feature is built only if useful to others (NC-31) |
| 31 | A change of model (roles, states) is half applied while venues trade, and the only engineer is away | OPEN: `09` and the planner (GG §4 row 94). Default: migrations go ring by ring like releases, each reversible from a written runbook a second person can run |
| 32 | Nimbus is sold or stops trading; Nimbus must move hosting region while bars trade to 05:00 | The contract gives a 90-day run-off and a full export; source-code escrow is OPEN, lawyer. The move is OPEN: `09` and O11; the Usage heat map names the quietest window |
| 33 | The venue's URA and EFRIS sign-in is held by an outside accountant, on that person's email and phone | OPEN (pass 3, GAPS G-87): the survey of day −21 asks only "EFRIS status". No rule says who must hold the credentials at set-up, how long regaining them takes, or what happens when that accountant leaves. Planner and owner, before the first survey; it stands in front of checklist item 6 |
| 34 | The first Friday night, before P10: a Nimbus person must look inside the first venue's data to fix a fault | OPEN (pass 3, GAPS G-85): before P10 there is no venue grant, no access page and no console role, so Nimbus's people would read production directly; V3-23 and the contract of §17 ("the access rules of §7 word for word") promise what the first venues cannot yet be given, and fleet health is P10 too. `10` has every such look agreed in writing and logged by hand until P10; whether a grant record and the venue's access page are pulled into P12 is the planner's call |

## Build steps
| Step | Phase | Prompts | Done when | Test |
|---|---|---|---|---|
| Keep `billing`, `ops-portal`, `tenancy`, `device-registry`, `controlplane` out of the clean-up; rule on the unseeded keys; a Nimbus staff role outside any Business | P0, P1 (K4) | Inside both | No route answers 403 to its right holder | Rights-matrix test; `billing.e2e-spec.ts` back in the default run |
| Heartbeat writer, health fields, device key and enrolment on `Device` (P2, V3-29) and passkeys (P3), reused by the console | P2, P3 | Inside both | `lastSeenAt` is written every 30 s; no console sign-in without a passkey | Cut the network: the row turns amber at 2 minutes; token cross-use test |
| a. Business billing fields, type, ten states, lifecycle entries, usage-day roll-up; Venues and One venue | P10 | 1 | "High users" is right for three seeded venues | Demo and internal types are left out of every measure |
| b. Price list, subscriptions, invoices, payments, matching, withholding, credit notes, our own EFRIS; Money; Owner › Billing | P10 | 2 | An invoice paid 94 % plus a certificate reads Paid | Every figure equals the sum of its rows |
| c. Reminders, licence lease, day-boundary lock, Keep trading today, lock screen | P10 | 2 | A suspended Business closes tonight's bills and cannot open tomorrow | The planted faults of the next section |
| d. Fleet health, alerts tied to the open day, on-call; Health | P10 | 1 | A closed venue raises no offline alert | Frozen-clock test at 05:00 |
| e. Console database role, grants, view-as, act-for, emergency access, Settings › Nimbus access, Audit | P10 | 2 | No grant, no bill | GE gate 24 |
| f. Home, health score, Today, weekly digest, after the redraw is scored 9 of 10 | P10 | 1 | Each of the 25 questions is reached in two taps | Tap-count script |
| g. Releases, flags and rings; Team and rights; Support inbox; partners and commission. Catalogue and Data screens are counted in `06` | P10 | 1 | A Friday 17:00 promote is refused | Release-window test |
| Import workbook with preview and undo | P7 | Inside P7 | A 300-row menu imports and reverses as one batch | Row-and-reason report on planted bad rows |
| Demo venue with 90 days of history and training mode; set-up checklist with the go-live gate (all part of go-live under V3-35); Get help, printer reroute, manager PIN reset; full export, status page, restore drill; SambaPOS pack tested on a real backup; later, the ROI calculator and comparison page | P12 | 5 of P12's 8 to 10; 1 more on its second run | A rehearsal night passes all 20 items | A training sale reaches no kitchen printer, stock, EFRIS or report |

The console takes 10 of P10's 14 to 18 prompts; the console catalogue and data product steps of `06` take 5 to 6, so P10 is 15 to 16 in all. GG §7.4 advises that steps d to g can wait for about 10 paying clients; a to c are needed before the second paying Business. The first venue goes live before P10: it is invoiced by hand through URA's portal and nothing locks.

## Checks and gates
| Planted fault | Must go red |
|---|---|
| The state check is moved from "open day" to "every request" | A suspended Business can no longer close tonight's bills |
| The unmatched-payment guard is removed; the lease check is skipped | A Business with a payment in the queue moves to Restricted; a device 15 days without contact opens a new day |
| The grant check is removed from one console route | A bill is returned without a live grant; a view session writes; a console read has no matching entry on the venue's access page (GE gate 24) |
| A console token is offered to the venue API; reseller A asks for reseller B's venue | The token is accepted; anything other than "not found" comes back |
| An issued invoice is edited; cash is recorded and confirmed by the same person; a suspension is confirmed by one person | Any of the three succeeds |
| A reminder is queued for 19:00 on a trading day | It is sent |
| A fixture with 12 venues renders a share | A per cent prints instead of "n of m" |
| A demo or internal Business holds a subscription | It appears in `nc.mrr` or `nc.sales_recorded` |
| A venue with no open day has silent devices | An offline alert is raised |
| A support role is granted a column on PIN or pay tables; the redrawn Home gains a third list, a second filled shape or a rolling number | The privilege gate passes; the look check passes |

## For the owner
| No. | Decision | Default |
|---|---|---|
| O8 | Plan names, what sits in each, list prices, set-up fees, prepay terms | The placeholders of §13; shown to nobody |
| O3 | Tax adviser: T3 (one EFRIS acceptance test for every client, or one each), T14 (may a client withhold 6 % as a professional fee), T15 (15 % on foreign hosting and tools) | Appoint before the first invoice |
| O10, O13 | Pesapal: card partner, rival or both. Visits to a SambaPOS venue and a Simphony venue, with a real backup to test the export packs | Integrate for cards and compete on the POS; visits open |
| O11, O12 | Hosting country; registering Nimbus as processor and controller (UGX 100,000 a year [V GC §9.1]); the contract set of §17 | Before the first real venue |
| O7 | Dark theme for the console; five range pills on a laptop | No dark theme; five pills under the ADR |
| NC-O1 | Is Nimbus VAT-registered now, or only from UGX 300 million | Ask the accountant; both invoice forms are built |
| NC-O2 | Grace: Restricted on day 15, Suspended on day 30, Churned on day 60; Keep trading today by the Owner or a Manager, once per cycle | As stated |
| NC-O3 | Trial | No free live trial; 14 days on a demo copy, and 60 days' subscription back |
| NC-O4 | The first ten venues | Full list price, set-up fee halved, in return for a reference and weekly feedback (GF §12.6) |
| NC-O5 | Night cover, and who is on call | To 03:00, and 05:00 on Friday and Saturday; four people in turn, paid |
| NC-O6 | Own collections (direct MTN and Airtel links, or an aggregator); resellers; hardware resale; pause fee | Aggregator first; 20 % for 12 months; no resale, a tested list and a loaner pool; 20 % |

## Still unverified
1. The code was read by D1 and GB, not by W8 or GF. Mapping the seven built subscription states onto the ten here is a proposal and has not been tried. Nimbus's own client count, VAT status and real costs are not known: every line of §13 is an assumption.
2. Simphony's price in Uganda and which Kampala venues run which system are not public. No Ugandan SambaPOS installer was found by name. SambaPOS tables beyond three are from memory; Simphony's export of floor plans, open checks and recipes was not found. Neither pack has run on a real backup.
3. MTN pre-approval (auto-debit) in Uganda, Airtel's standing instruction, aggregator fees and message costs are UNKNOWN. What Ugandan software vendors do for recurring billing was verified for none.
4. Whether one EFRIS acceptance test covers every client, and whether a client may withhold 6 % from a software fee, wait for the adviser.
5. Robinhood's product was not opened; its chart details are from memory [PK W8 §1.6]. The console home had passed a third fresh review at 9.0 from screenshots; those drawings were withdrawn on 26 Dec 2026 and replaced by the console in the working prototype (`design/dashboards/`), redrawn the same evening and rated with the rest of the set at 8.5.
6. Whether Nimbus may keep a sealed archive for the tax period after a Business leaves (GG row 55), against deletion of personal data at 180 days (GE §4.4; V3-34 keeps records 5 years after the tax period), is a question for the lawyer (GC question L9). The shilling moved from about 3,700 to about 4,300 to the dollar in four months [2H GF]; every dollar conversion here is soft.
