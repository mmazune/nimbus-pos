# T17 Done-when 1: the real case, three runs in a row

Each run below is one run of `test/t17-real-case.e2e-spec.ts` on a fresh venue of `nimbus_event_t17_after`. The run appends its own block.

The four bills of Saturday 26 December 2026:

| Bill | Covers | Lines | Paid |
|---|---|---|---|
| A, 19:10 | 4 | a tilapia and two juices | cash |
| B, 22:40 | none | two paellas and a juice; printed, then one paella taken off after the print (made) | card |
| C, 23:55 | none | a tilapia | card |
| D, 01:10 on Sunday's clock, still Saturday's business day | none | two juices | mobile money the cashier did not see |

On Sunday a juice of bill A is given back. Then a raw SQL change to bill A's payment. Monday 02:00 is the nightly check on two servers.

## Run of 2026-12-31T11:12:08.511Z (venue cmybgs1iz00166076yhtoevc9)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 54576) claimed run jrmybgs84pb5a508ff10b99b6c and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T11:37:09.326Z (venue cmybhoa8m0016dpd04pvi5qw5)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 93141) claimed run jrmybhoe8e0a81e46794522eb9 and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T11:38:35.759Z (venue cmybhq4xc0016xtzn34kkqxs4)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 94149) claimed run jrmybhq8xg6edf99009f1210c4 and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T12:43:33.062Z (venue cmybk1fsw17befjcae8rdqtzw)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 53851) claimed run jrmybk1rzhee79cb2444dc2ef0 and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T13:35:43.047Z (venue cmyblwphz00xz10qjzeinintl)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 99272) claimed run jrmyblwv6oce51fabc27a28c90 and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T14:03:29.285Z (venue cmybmwf7017bzt9t20co6sftz)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 30834) claimed run jrmybmwkow2ee8c3cafe4bdaaf and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T14:25:37.928Z (venue cmybnowpo0hwogzktazvd2iij)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 57965) claimed run jrmybnp2181418b70491900c9c and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
## Run of 2026-12-31T14:57:15.908Z (venue cmybotmg117b5qtb8r7ykkshd)

- Saturday 2026-12-26, four bills: home gross 139000, net 117797, VAT 21203, before VAT and discounts 117797; cash 44000, card 83000, mobile money 12000.
- Sales by item 117797.00 = its CSV 117797.00; sales by waiter net 139000.00; report 1 cash 44000.00; kept after close: before VAT 117797, net 117797, charged 139000.
- Void after print: 1 line, 45000.00, made. Covers 4.00; the bill with none is named in what is missing. Mobile money not seen: UNVERIFIED.
- Sunday 2026-12-27 refund 6000 on Sunday; Saturday's refunds stay 0.
- 02:00 on Monday: server A (pid 84869) claimed run jrmybotqk7b3ae9af2cb3664f6 and was killed; server B finished it (tries 2); 37 checks for 2026-12-26, 6 differ; MEASURES_DIFFER for money.collected@2026-12-26 told 1 time.
