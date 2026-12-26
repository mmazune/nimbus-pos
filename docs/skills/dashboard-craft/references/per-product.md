# Dashboard craft: per-product notes

The restaurant, group and vendor pages are drawn in the kit. For the others the lead pictures are proposals [P]: draw them, then rate them.

| Product | Lead picture | A measure nobody else would show |
|---|---|---|
| Restaurant, one venue | Bars by hour with now and still to come | Each 1,000 shillings; clean nights; order to plate this hour |
| Restaurant group | Hills by branch on one scale | Which branch will miss its week, and by how much |
| Vendor console | A wall of clients by month: paid, late, not paid | What we earn as a share of what a client sells |
| Property system | Rooms by night: a line a room or a floor, a square a night, occupied, arriving, empty, blocked [P] | Nights lost because a room was not ready |
| Lender | The loan book as squares, one a loan or one a fixed amount, by age band, late in gold, over 90 days in red [P] | Each 1,000 lent: back, on time, late, lost |
| Asset manager | Value as an area with money in and out marked under it by month [P] | What the client would hold had he done nothing |

### Restaurant POS owner
- Hero: net sales for the trading day so far, against the usual same weekday to the same time (D50). Tiles: guests, spend per guest, what is left after food and drink, order to plate this hour.
- "Yesterday" is one tap away and marked final; today is "so far" until day close.
- "Needs you" holds approvals, a till short or over, a stock variance, unsynced tills and a day not closed, each against the venue's own usual.
- Profit, cash position and stock loss lead the Money and Stock section pages on the same skeleton (P3). On the home, that project's own document rules the blocks: the money line and Items stand where frame P1 shows PAYMENTS and RECORDS.
### Group or command centre
- Hero: the group total with its count ("38 of 41 tills closed") and a "Partial" pill while any venue is missing.
- The first breakdown is a ranked list of venues; each opens that venue's home in the panel.
- Each branch keeps its own colour everywhere; side by side carries a "Best" tag; a "per seat" and "per guest" switch for venues of different size.
- A group change counts only venues trading in both periods (D52). Under 20 venues, shares read "n of m" (D29).
### Vendor console, in the calm trading-app manner (mechanisms only)
- One lead number a page and the wall of clients under it. It opens on what was collected, because that matches the sentence above it.
- Range pills sit under the chart, 44 px high: three on a phone (1M, 3M, 1Y) with the rest behind "More". **ADR** for five in a row on a laptop (1W, 1M, 3M, 1Y, All), since the house kit caps chips at three. A pill changes the number and the line together: the number in one frame, the line in 200 ms.
- Scrubbing puts the value at the finger into the hero (D45). 
- Lists: 64 px rows with a name, one grey line, a 64 × 24 px sparkline, a value and a signed change.
- No neon, no black ground by default, no red against green alone. Where up is bad (churn, overdue, errors) the colour follows `upIsGood`. A dark theme needs an ADR and a palette that passes the validator on the dark card.
### Property system's directors
- Hero: collected this month against last month to the same day. Tiles: owed now with the number of debtors, occupancy in points, bookings in the next 30 days.
- One figure per currency. Two currencies are never added into one total.
- "Owe the most" is a ranked list of 5; each row opens the debt rows in the panel. Occupancy is a road to its target.
- Directors read on paper: the monthly report is P6 and prints to A4 with its table (D89).
### Lender's management screen
- Five tiles at most. Each holds one big number, two small ones, an 8-week line with its first, last, high and low printed, and a stamp. The screen changes nothing: no filled button.
- Arrears show as age bands (1 to 30, 31 to 90, over 90 days), each with its amount, `upIsGood: false`.
- Gaps are said in the number: "212 of 240 loans read", "Not read yet".
- Each tile loads alone and opens its rows on the same screen. The weekly email repeats the five with the change, names no person, and is not sent when nothing changed.
### Asset manager's console
- Hero: assets under management as at the last valuation, with its date in the stamp ("as at 24 Dec 2026, close"), against the valuation before.
- Performance is one line against one named benchmark in the neutral token, both indexed to 100 at the start of the range. Never a second axis.
- Every return states its period and whether it is net or gross of fees, and comes from a signed-off data file. A period under 12 months is not annualised.
- Flows are a waterfall: opening value, money in, money out, gain or loss, fees, closing value. Allocation is a ranked list, never a donut.

