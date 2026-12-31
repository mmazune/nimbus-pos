import { Col, Fact } from './sources';
import { FilterDim } from './filters';

/**
 * T17 part 4: the register of measures, the 52 of 02 §2 (V3-6). Every field 02 names
 * (`id · name · unit · formula · base · grain · upIsGood · compactAllowed · defaultCompare ·
 * floorForPercent · drillTarget · permission · definition · comesFrom · ask · asAtSource`) plus
 * 02's three of ours (`needs`, `notSetUpText`, `phase`). Each measure has one `figureOf` and one
 * `rowsFor` (measures.service.ts); pages, files, mail and tests import those two and nothing else.
 *
 * `permission` is the W5 §3.11 family as 02 writes it; the route checks `measures:read`, and a
 * measure that shows one person's pay checks `pos:hr:compensation:read` (L1 part 7). None of the 52
 * shows pay yet: wages come with P6 (`profit.per_1000` waits for them).
 */

export type Unit =
  | 'UGX'
  | 'count'
  | 'percent'
  | 'minutes'
  | 'days'
  | 'class'
  | 'time'
  | 'nights'
  | 'ml'
  | 'guests'
  | 'times';

/** One part of a summed figure: a source's column, added or taken away, for some methods only. */
export interface Term {
  fact: Fact;
  col: Col;
  sign: 1 | -1;
  /** `LIKE` patterns on the row's method; a row counts when it matches one. */
  method?: string[];
  /** T19 0a: paid bills only, as day-tax counts them (read from the rows, never kept totals). */
  paidOnly?: boolean;
}

export type GroupBy = 'hour' | 'section' | 'person' | 'item' | 'method' | 'category' | 'day';

export interface MeasureDef {
  id: string;
  w3: string | null;
  name: string;
  unit: Unit;
  formula: string;
  base: string;
  grain: string;
  upIsGood: boolean | null;
  compactAllowed: boolean;
  defaultCompare: string;
  floorForPercent: number | null;
  drillTarget: string;
  permission: string;
  definition: string;
  comesFrom: string;
  ask: string;
  asAtSource: string;
  needs: string[];
  notSetUpText: string | null;
  phase: string;
  /** How it is worked out: a sum of terms, one measure over another, its own rows, or not yet. */
  kind: 'sum' | 'ratio' | 'own' | 'not-set-up';
  terms?: Term[];
  num?: string;
  den?: string;
  /** A ratio times this (100 for a percentage). */
  scale?: number;
  groupBy?: GroupBy;
  /** The filters it answers; another filter gets "not by this filter", never a wrong figure. */
  dims: FilterDim[];
  /** Shows one person's pay: only to whoever holds `pos:hr:compensation:read`. */
  pay?: boolean;
  /** Read for one moment (open bills now), not summed over days. */
  now?: boolean;
}

const GRAIN =
  'Follows the range: hourly up to 2 days, daily up to 35 days, weekly up to 26 weeks, then monthly (OM-9)';
const USUAL = 'Usual weekday to the same time (OM-4, OM-5)';
const NET: Term[] = [
  { fact: 'LINE', col: 'net', sign: 1 },
  { fact: 'REFUND', col: 'net', sign: -1 },
];
const ALL3: FilterDim[] = ['section', 'person', 'hour'];

type Base = Omit<
  MeasureDef,
  | 'grain'
  | 'compactAllowed'
  | 'floorForPercent'
  | 'comesFrom'
  | 'ask'
  | 'asAtSource'
  | 'needs'
  | 'notSetUpText'
  | 'phase'
  | 'dims'
  | 'definition'
> &
  Partial<MeasureDef>;

function m(d: Base): MeasureDef {
  return {
    grain: GRAIN,
    compactAllowed: d.unit === 'UGX',
    floorForPercent: d.unit === 'UGX' ? 1 : d.unit === 'count' ? 2 : null,
    comesFrom: 'The sale and its lines as written at Send and at payment (02 §3)',
    ask: `What is ${d.name.toLowerCase()} for these days?`,
    asAtSource: 'The newest fact read, or the build time of the kept totals for a closed day',
    needs: [],
    notSetUpText: null,
    phase: 'P2 (T17)',
    dims: ALL3,
    definition: d.formula,
    ...d,
  } as MeasureDef;
}

function notYet(
  d: Omit<Base, 'kind'> & { needs: string[]; notSetUpText: string; phase: string },
): MeasureDef {
  return m({ ...d, kind: 'not-set-up' });
}

export const REGISTER: MeasureDef[] = [
  m({
    id: 'sales.net',
    w3: 'A3',
    name: 'Net sales ex VAT',
    unit: 'UGX',
    formula:
      "Sum over sent, unvoided lines of paid bills (and, while the day is open, of bills still open: the answer's notPaidYet says how much) of the line's net before VAT (price × quantity − discounts − comps, VAT taken out), less refunds done that day",
    base: 'Itself',
    upIsGood: true,
    defaultCompare: USUAL,
    drillTarget: 'Bills, by hour',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: NET,
  }),
  m({
    id: 'sales.charged',
    w3: 'A2',
    name: 'Sales charged, VAT in',
    unit: 'UGX',
    formula: 'The same lines with VAT left in, less refunds; service charge and tips left out',
    base: 'Money line only',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [
      { fact: 'LINE', col: 'charged', sign: 1 },
      { fact: 'REFUND', col: 'charged', sign: -1 },
    ],
  }),
  m({
    id: 'sales.gross',
    w3: 'A1',
    name: 'Sales before discounts',
    unit: 'UGX',
    formula: 'List price × quantity on sent, unvoided lines, before VAT',
    base: 'Itself',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'gross', sign: 1 }],
  }),
  m({
    id: 'sales.by_hour',
    w3: 'A11',
    name: 'Net sales by hour',
    unit: 'UGX',
    formula: '`sales.net` by clock hour of Send inside the business day',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'Usual weekday, same hour',
    drillTarget: 'Bills of that hour',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: NET,
    groupBy: 'hour',
  }),
  m({
    id: 'sales.by_section',
    w3: 'A9',
    name: 'Net sales by section',
    unit: 'UGX',
    formula: '`sales.net` by who made it (the section frozen at Send); share = section ÷ total',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: USUAL,
    drillTarget: 'The Section page, then items',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: NET,
    groupBy: 'section',
  }),
  m({
    id: 'sales.by_category',
    w3: 'A13',
    name: 'Net sales by category',
    unit: 'UGX',
    formula: "`sales.net` by the item's category",
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'The equal period before',
    drillTarget: 'Items, then bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: NET,
    groupBy: 'category',
    definition:
      "`sales.net` by the item's category. The category is read as it stands now: the line does not keep it at Send yet (02 §3 lists it; T16B).",
  }),
  m({
    id: 'sales.by_waiter',
    w3: 'F10',
    name: 'Net sales per waiter',
    unit: 'UGX',
    formula:
      "`sales.net` by the person who sent the line (else the bill's waiter); per cover and per bill beside it",
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'Peer middle, same role',
    drillTarget: "That person's bills",
    permission: 'report:sales:by_staff',
    kind: 'sum',
    terms: NET,
    groupBy: 'person',
  }),
  m({
    id: 'sales.bills',
    w3: 'B2',
    name: 'Bills',
    unit: 'count',
    formula: 'Count of closed bills',
    base: 'Count',
    upIsGood: null,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'BILL', col: 'count', sign: 1 }],
    definition:
      "Count of closed bills of the day. A bill's section is where its first line was sold.",
  }),
  m({
    id: 'sales.avg_bill',
    w3: 'B4',
    name: 'Average bill',
    unit: 'UGX',
    formula: '`sales.net` ÷ `sales.bills`',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'The equal period before',
    drillTarget: 'Bills, largest first',
    permission: 'report:sales:summary',
    kind: 'ratio',
    num: 'sales.net',
    den: 'sales.bills',
  }),
  m({
    id: 'guests.covers',
    w3: 'B1',
    name: 'Covers',
    unit: 'count',
    formula: 'Sum of the cover count on closed bills of the business day',
    base: 'Count',
    upIsGood: true,
    defaultCompare: USUAL,
    drillTarget: 'Bills by day-part',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'BILL', col: 'covers', sign: 1 }],
  }),
  m({
    id: 'guests.spend',
    w3: 'B3',
    name: 'Spend per cover',
    unit: 'UGX',
    formula:
      'Net sales of bills with covers ÷ `guests.covers`; bills with no covers are left out and counted beside it',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Bills by section',
    permission: 'report:sales:summary',
    kind: 'ratio',
    num: 'guests.spend_net',
    den: 'guests.covers',
  }),
  m({
    id: 'sales.open_tabs',
    w3: 'A16',
    name: 'On open tables and tabs',
    unit: 'UGX',
    formula: 'Unpaid balance of open bills; their count; the oldest age',
    base: 'VAT in (money)',
    upIsGood: null,
    defaultCompare: 'Usual count by now',
    drillTarget: 'Open bills, oldest first',
    permission: 'dash:today:view',
    kind: 'own',
    now: true,
    dims: ['section', 'person'],
  }),
  m({
    id: 'menu.units',
    w3: 'C1',
    name: 'Units sold by item',
    unit: 'count',
    formula: 'Quantity per item',
    base: 'Count',
    upIsGood: true,
    defaultCompare: 'Usual by now (average of the last 4 same weekdays to this time)',
    drillTarget: 'The item, then its bills',
    permission: 'report:menu:quantities',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'qty', sign: 1 }],
    groupBy: 'item',
  }),
  m({
    id: 'menu.earned',
    w3: 'C3',
    name: 'Earned per portion',
    unit: 'UGX',
    formula: '(Price before VAT − cost frozen at Send) ÷ portions, per item',
    base: 'Money',
    upIsGood: true,
    defaultCompare: 'The 28 days before',
    drillTarget: 'Item card',
    permission: 'report:menu:performance',
    kind: 'ratio',
    num: 'menu.earned_total',
    den: 'menu.units',
    groupBy: 'item',
  }),
  m({
    id: 'menu.class',
    w3: 'C6',
    name: 'Keep, promote, reprice or rethink',
    unit: 'class',
    formula:
      "Popular (units at or above 70 % of the category's average per item) crossed with earned per portion at or above the category's sales-weighted average",
    base: 'Class',
    upIsGood: null,
    defaultCompare: 'The 28 days before',
    drillTarget: 'Items in the class',
    permission: 'report:menu:performance',
    kind: 'own',
  }),
  m({
    id: 'menu.sold_out',
    w3: 'C10',
    name: 'Sold-out time',
    unit: 'minutes',
    formula: 'Minutes an item was marked sold out (raised to cleared), by item',
    base: 'Minutes',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Sold-out log',
    permission: 'report:soldout:log',
    kind: 'own',
    dims: [],
    definition:
      'Minutes an item was marked sold out, from the sold-out alert being raised to its clearing (still out: to now). Lost sales are not worked out yet: they need the usual units an hour (T26).',
  }),
  m({
    id: 'cost.recipe_pct',
    w3: 'D3',
    name: 'Cost of sales at recipe cost',
    unit: 'percent',
    formula: 'Sum of (quantity × cost frozen at Send) ÷ `sales.net`',
    base: 'Net sales before VAT',
    upIsGood: false,
    defaultCompare: 'Usual weekday, in points',
    drillTarget: 'Items by share of cost',
    permission: 'report:cost:margin',
    kind: 'ratio',
    num: 'cost.at_send',
    den: 'sales.net',
    scale: 100,
  }),
  m({
    id: 'profit.gross_est',
    w3: 'D5',
    name: 'Gross profit so far (estimate)',
    unit: 'UGX',
    formula: '`sales.net` − cost frozen at Send; "Estimate" while any sold item has no known cost',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Items, then bills',
    permission: 'report:cost:margin',
    kind: 'sum',
    terms: [...NET, { fact: 'LINE', col: 'cost', sign: -1 }],
  }),
  m({
    id: 'stock.loss',
    w3: 'D9-D11',
    name: 'Stock loss',
    unit: 'UGX',
    formula: 'Count differences below book + waste + marked missing, at cost',
    base: 'Net sales before VAT',
    upIsGood: false,
    defaultCompare: 'Last week to the same day',
    drillTarget: 'The three kinds, then entries',
    permission: 'report:stock:variance',
    kind: 'own',
    dims: ['person'],
  }),
  m({
    id: 'stock.count_diff',
    w3: 'D9',
    name: 'Count differences',
    unit: 'UGX',
    formula: '(Counted − book) × cost, by item and store',
    base: 'Cost',
    upIsGood: false,
    defaultCompare: 'The count before',
    drillTarget: 'Count sheet and ledger',
    permission: 'report:stock:variance',
    kind: 'own',
    dims: ['person'],
  }),
  m({
    id: 'stock.waste',
    w3: 'D10',
    name: 'Waste',
    unit: 'UGX',
    formula: 'Take-outs with a waste reason × cost',
    base: 'Cost; % of net sales before VAT',
    upIsGood: false,
    defaultCompare: 'Last week',
    drillTarget: 'Entries by reason and person',
    permission: 'report:stock:waste',
    kind: 'own',
    dims: ['person'],
  }),
  m({
    id: 'stock.missing',
    w3: 'D11',
    name: 'Marked missing',
    unit: 'UGX',
    formula: '"Missing" take-outs × cost',
    base: 'Cost',
    upIsGood: false,
    defaultCompare: 'Last week',
    drillTarget: 'Entries',
    permission: 'report:stock:variance',
    kind: 'own',
    dims: ['person'],
  }),
  m({
    id: 'stock.value',
    w3: 'D6',
    name: 'Stock on hand',
    unit: 'UGX',
    formula: 'Quantity × cost per unit, by store',
    base: 'Cost',
    upIsGood: null,
    defaultCompare: "Last week's close",
    drillTarget: 'Store, then item',
    permission: 'stock:value:view',
    kind: 'own',
    now: true,
    dims: [],
  }),
  m({
    id: 'stock.days_cover',
    w3: 'D7',
    name: 'Days of cover',
    unit: 'days',
    formula: 'Stock value ÷ average daily usage at cost over 28 days',
    base: 'Days',
    upIsGood: null,
    defaultCompare: 'Days to the next delivery',
    drillTarget: 'Items at risk',
    permission: 'report:stock:levels',
    kind: 'own',
    now: true,
    dims: [],
  }),
  notYet({
    id: 'bar.pour_variance',
    w3: 'E4',
    name: 'Pour variance by brand',
    unit: 'ml',
    formula:
      '(Opening + issued − closing) − serves sold × ml per serve; in ml, at cost and at selling price',
    base: 'ml and UGX',
    upIsGood: false,
    defaultCompare: 'The shift count before',
    drillTarget: 'The shift counts',
    permission: 'report:stock:variance',
    needs: ['Bottle counts per shift in ml', 'ml per serve on each drink'],
    notSetUpText: 'Not set up: the bar does not count bottles per shift in ml yet.',
    phase: 'P4 (T21: the bar counts)',
  }),
  m({
    id: 'money.collected',
    w3: 'A4',
    name: 'Paid so far, VAT in',
    unit: 'UGX',
    formula: 'Payments taken − refunds paid out',
    base: 'VAT in',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Payments by method',
    permission: 'report:payments:method',
    kind: 'sum',
    terms: [
      { fact: 'PAYMENT', col: 'amount', sign: 1, method: ['%:COMPLETED'] },
      { fact: 'REFUND', col: 'charged', sign: -1 },
    ],
    dims: ['person', 'hour'],
  }),
  m({
    id: 'money.cash_expected',
    w3: 'G2',
    name: 'Cash expected in drawers',
    unit: 'UGX',
    formula: 'For each open till: float + cash taken − cash refunds since it opened',
    base: 'VAT in',
    upIsGood: null,
    defaultCompare: 'The count at close',
    drillTarget: 'Till session',
    permission: 'report:till:sessions',
    kind: 'own',
    now: true,
    dims: ['person'],
    definition:
      "For each open till: its float, plus cash payments on that till since it opened, less cash refunds. Pay-outs and drops are not recorded apart yet: the till's own expected figure is used when the till keeps one.",
  }),
  m({
    id: 'money.till_diff',
    w3: 'G2',
    name: 'Till over or short',
    unit: 'UGX',
    formula: 'Counted − expected, per till session closed in the days',
    base: 'UGX',
    upIsGood: null,
    defaultCompare: "The cashier's last 28 days",
    drillTarget: 'Count sheet and drops',
    permission: 'report:till:sessions',
    kind: 'own',
    dims: ['person'],
  }),
  m({
    id: 'money.momo_received',
    w3: null,
    name: 'Mobile money received',
    unit: 'UGX',
    formula: 'Mobile-money payments taken (paid, matched or claimed), by network',
    base: 'VAT in',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Payments',
    permission: 'report:payments:method',
    kind: 'sum',
    terms: [{ fact: 'PAYMENT', col: 'amount', sign: 1, method: ['MOMO:%:COMPLETED'] }],
    groupBy: 'item',
    dims: ['person', 'hour'],
  }),
  m({
    id: 'money.momo_unmatched',
    w3: 'G4, G5',
    name: 'Mobile money not matched',
    unit: 'UGX',
    formula:
      'Count, value and oldest age of mobile-money payments not confirmed (waiting, or taken but not seen)',
    base: 'UGX',
    upIsGood: false,
    defaultCompare: 'Zero',
    drillTarget: 'The payments',
    permission: 'money:now:view',
    kind: 'sum',
    terms: [
      { fact: 'PAYMENT', col: 'amount', sign: 1, method: ['MOMO:UNVERIFIED:%', 'MOMO:%:PENDING'] },
    ],
    dims: ['person', 'hour'],
  }),
  notYet({
    id: 'money.card_unsettled',
    w3: 'G6',
    name: 'Card, awaiting settlement',
    unit: 'UGX',
    formula: 'Card payments not yet on a bank line, with the date due',
    base: 'VAT in',
    upIsGood: null,
    defaultCompare: 'The date due',
    drillTarget: 'Batches',
    permission: 'money:now:view',
    needs: ['Bank lines matched to card batches'],
    notSetUpText: 'Not set up: card payments are not matched to bank lines yet.',
    phase: 'P6 (L4: the bank)',
  }),
  m({
    id: 'money.held',
    w3: 'G13',
    name: 'Held for guests',
    unit: 'UGX',
    formula: 'Deposits taken and not yet used or given back',
    base: 'UGX owed',
    upIsGood: null,
    defaultCompare: "Yesterday's close",
    drillTarget: 'The ledger, by age',
    permission: 'money:now:view',
    kind: 'own',
    now: true,
    dims: [],
    needs: ['Vouchers and guest credit (T22)'],
    definition:
      'Booking deposits received and not yet applied, given back or forfeited. Vouchers, covered-tab deposits and guest credit are not recorded yet: the answer says so.',
  }),
  notYet({
    id: 'money.not_yours',
    w3: null,
    name: 'Not yours',
    unit: 'UGX',
    formula: 'VAT owed + tips and service charge held for staff + `money.held` + suppliers unpaid',
    base: 'UGX owed',
    upIsGood: null,
    defaultCompare: 'Last week',
    drillTarget: 'Each part',
    permission: 'money:now:view',
    needs: ['VAT owed net of input VAT (P6)', 'Suppliers unpaid from the books (P6)'],
    notSetUpText: 'Not set up: it needs VAT owed and suppliers unpaid from the books.',
    phase: 'P6 (L2, L3)',
  }),
  notYet({
    id: 'tax.vat_owed',
    w3: 'K12',
    name: 'VAT owed so far',
    unit: 'UGX',
    formula:
      'VAT inside sales since the last return, less input VAT on purchases with a valid fiscal document',
    base: 'UGX',
    upIsGood: null,
    defaultCompare: 'The period before',
    drillTarget: 'Fiscal documents',
    permission: 'report:tax:vat',
    needs: ["The last VAT return's date", 'Input VAT on purchases with a fiscal document (P6)'],
    notSetUpText:
      'Not set up: input VAT and the last return come with the books. The VAT inside sales is in GET /money/day-tax.',
    phase: 'P6 (L2)',
  }),
  notYet({
    id: 'tax.fiscal_pending',
    w3: 'N7',
    name: 'Receipts not yet fiscalised',
    unit: 'UGX',
    formula: 'Count, value, tax and oldest age of fiscal documents not yet fiscalised',
    base: 'UGX',
    upIsGood: false,
    defaultCompare: 'Zero',
    drillTarget: 'The EFRIS queue',
    permission: 'report:tax:vat',
    needs: ['The EFRIS queue of fiscal documents'],
    notSetUpText: 'Not set up: receipts are not sent to EFRIS yet.',
    phase: 'P5 (EFRIS)',
  }),
  m({
    id: 'loss.discounts',
    w3: 'H1, H7',
    name: 'Discounts and on the house',
    unit: 'UGX',
    formula: 'Discount and comp value before VAT; rate = ÷ `sales.net`',
    base: 'Net sales before VAT',
    upIsGood: false,
    defaultCompare: "The venue's 12-week level",
    drillTarget: 'Each discount',
    permission: 'report:discounts_voids',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'discounts', sign: 1 }],
  }),
  m({
    id: 'loss.voids_sent',
    w3: 'H3',
    name: 'Voids after Send',
    unit: 'UGX',
    formula: 'Value before VAT of lines voided after Send; made and not made apart',
    base: 'Net sales before VAT',
    upIsGood: false,
    defaultCompare: "The venue's 12-week level",
    drillTarget: 'Each void',
    permission: 'report:discounts_voids',
    kind: 'sum',
    terms: [{ fact: 'VOID', col: 'net', sign: 1 }],
    groupBy: 'method',
  }),
  m({
    id: 'loss.voids_printed',
    w3: 'H5',
    name: 'Voids after the bill was printed',
    unit: 'UGX',
    formula: 'Value, VAT in, of lines voided after the bill was printed',
    base: 'UGX',
    upIsGood: false,
    defaultCompare: 'Zero expected; usual shown',
    drillTarget: 'Each void on its bill timeline',
    permission: 'report:discounts_voids',
    kind: 'sum',
    terms: [{ fact: 'VOID', col: 'charged', sign: 1, method: ['PRINTED:%'] }],
  }),
  m({
    id: 'loss.at_risk',
    w3: null,
    name: 'Money at risk today',
    unit: 'UGX',
    formula: 'Mobile money not matched + till shortages + voids after print',
    base: 'UGX',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'The exceptions',
    permission: 'loss:review',
    kind: 'own',
    dims: ['person'],
    needs: ['Count variance at selling price (T21)'],
    definition:
      "Mobile money not matched, plus till shortages, plus voids after the bill was printed, at their value. Today's count variance at selling price is not in it yet: the answer says so.",
  }),
  m({
    id: 'kitchen.ticket_time',
    w3: 'I1',
    name: 'Ticket time',
    unit: 'minutes',
    formula:
      'Median and 90th percentile of ready − sent, by section; late = past the minutes allowed (one function, late.ts)',
    base: 'Minutes',
    upIsGood: false,
    defaultCompare: 'Usual weekday, same hours',
    drillTarget: 'Tickets over target',
    permission: 'report:kitchen:times',
    kind: 'own',
  }),
  m({
    id: 'kitchen.order_to_plate',
    w3: null,
    name: 'Order to plate',
    unit: 'minutes',
    formula: 'Average of (ready − sent) over the lines finished',
    base: 'Minutes',
    upIsGood: false,
    defaultCompare: 'Usual weekday, same hour',
    drillTarget: 'Slowest orders',
    permission: 'report:kitchen:times',
    kind: 'own',
  }),
  m({
    id: 'guests.in_room',
    w3: null,
    name: 'Guests in the room',
    unit: 'guests',
    formula: 'Guest count on tables and tabs open now',
    base: 'Guests',
    upIsGood: true,
    defaultCompare: 'Seats',
    drillTarget: 'Open tables',
    permission: 'report:sales:summary',
    kind: 'own',
    now: true,
    dims: ['section', 'person'],
  }),
  m({
    id: 'floor.table_takings',
    w3: null,
    name: 'What a table earned',
    unit: 'UGX',
    formula: 'Net sales by table',
    base: 'UGX',
    upIsGood: true,
    defaultCompare: 'Room average',
    drillTarget: "The table's bills",
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'BILL', col: 'net', sign: 1 }],
    groupBy: 'item',
    definition:
      'Net sales before VAT of the closed bills of each table (refunds stay on the day they were done, not on the table).',
  }),
  m({
    id: 'floor.turns',
    w3: null,
    name: 'Times a table was used',
    unit: 'times',
    formula: 'Bills opened at tables ÷ tables',
    base: 'Times',
    upIsGood: true,
    defaultCompare: 'Room average',
    drillTarget: "The table's bills",
    permission: 'report:sales:summary',
    kind: 'own',
  }),
  m({
    id: 'sales.forecast_close',
    w3: null,
    name: 'Where tonight should end',
    unit: 'UGX',
    formula:
      'Sold so far + (usual remaining × how today compares so far, held between 0.7 and 1.3)',
    base: 'UGX',
    upIsGood: true,
    defaultCompare: 'Target if set, else usual',
    drillTarget: 'How it is worked out',
    permission: 'report:sales:summary',
    kind: 'own',
    definition:
      'Net sales so far + the usual rest of the day × (today so far ÷ usual so far), that ratio held between 0.7 and 1.3 [P]. With no comparison yet it says so. The week and the month come with T26.',
  }),
  notYet({
    id: 'target.day',
    w3: null,
    name: 'Target for the day',
    unit: 'UGX',
    formula: "Set by the owner; the day's share comes from weekday weights",
    base: 'UGX',
    upIsGood: null,
    defaultCompare: 'n/a',
    drillTarget: 'Targets',
    permission: 'pos:target:write',
    needs: ['A target table: measure, month, value, weekday weights (02 §4)'],
    notSetUpText: 'Not set up: no target has been set; targets come with the owner home.',
    phase: 'P2 (T26)',
  }),
  notYet({
    id: 'target.branch_week',
    w3: null,
    name: 'Target for the week',
    unit: 'UGX',
    formula: 'Set by the owner per branch and week',
    base: 'UGX',
    upIsGood: null,
    defaultCompare: 'n/a',
    drillTarget: 'Targets',
    permission: 'pos:target:write',
    needs: ['A target table (02 §4)'],
    notSetUpText: 'Not set up: no target has been set; targets come with the owner home.',
    phase: 'P2 (T26)',
  }),
  notYet({
    id: 'stock.runs_out_at',
    w3: null,
    name: 'Runs out at',
    unit: 'time',
    formula:
      'Now + (on hand at the station ÷ units sold an hour at tonight\'s pace); "none in the store" when the main store is at zero',
    base: 'Time',
    upIsGood: false,
    defaultCompare: 'Closing time',
    drillTarget: 'The item',
    permission: 'stock:levels:read',
    needs: ['Stock on hand per station, not only per store'],
    notSetUpText: 'Not set up: stock is kept per store, not per station.',
    phase: 'P4 (T21)',
  }),
  notYet({
    id: 'profit.per_1000',
    w3: null,
    name: 'Each 1,000 shillings',
    unit: 'UGX',
    formula:
      'VAT, recipe cost, wages and the rest, each ÷ billed with VAT × 1,000; the four add to 1,000',
    base: 'Of 1,000',
    upIsGood: true,
    defaultCompare: 'Usual of the last 4 same weekdays',
    drillTarget: 'Each part',
    permission: 'report:profit:read',
    needs: ['Wages by day (P6)'],
    notSetUpText: 'Not set up: wages by day come with the books.',
    phase: 'P6 (L5: pay)',
    pay: true,
  }),
  m({
    id: 'money.clean_night',
    w3: null,
    name: 'Clean nights',
    unit: 'nights',
    formula:
      'A closed day with every till within UGX 5,000 and no mobile money not matched; the run counts back from the last closed day',
    base: 'Nights',
    upIsGood: true,
    defaultCompare: 'Best run',
    drillTarget: 'The night',
    permission: 'pos:money:now:read',
    kind: 'own',
    dims: [],
  }),
  m({
    id: 'ahead.due',
    w3: null,
    name: 'Coming up',
    unit: 'UGX',
    formula: 'Supplier bills due in 7 and 30 days; deposits held shown apart and never subtracted',
    base: 'UGX',
    upIsGood: false,
    defaultCompare: 'n/a',
    drillTarget: 'The bill or booking',
    permission: 'pos:money:now:read',
    kind: 'own',
    now: true,
    dims: [],
  }),
  m({
    id: 'sales.by_bill_size',
    w3: null,
    name: 'How big a bill is',
    unit: 'count',
    formula: 'Bills by size band, VAT in',
    base: 'Bills; UGX',
    upIsGood: true,
    defaultCompare: 'Period before',
    drillTarget: 'Bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'BILL', col: 'count', sign: 1 }],
    groupBy: 'method',
  }),
];

/** Parts of other measures that are not shown on their own (not counted in the 52). */
export const PARTS: MeasureDef[] = [
  m({
    id: 'guests.spend_net',
    w3: null,
    name: 'Net sales of bills with covers',
    unit: 'UGX',
    formula: 'Net sales before VAT of the lines of bills that have a cover count',
    base: 'Net sales before VAT',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Bills',
    permission: 'report:sales:summary',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'net', sign: 1, method: ['COVERS'] }],
  }),
  m({
    id: 'cost.at_send',
    w3: null,
    name: 'Cost frozen at Send',
    unit: 'UGX',
    formula: 'Sum of quantity × cost frozen at Send',
    base: 'Cost',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Items',
    permission: 'report:cost:margin',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'cost', sign: 1 }],
  }),
  m({
    id: 'menu.earned_total',
    w3: null,
    name: 'Earned, all portions',
    unit: 'UGX',
    formula: 'Net before VAT − cost frozen at Send',
    base: 'Money',
    upIsGood: true,
    defaultCompare: 'The 28 days before',
    drillTarget: 'Items',
    permission: 'report:menu:performance',
    kind: 'sum',
    terms: [
      { fact: 'LINE', col: 'net', sign: 1 },
      { fact: 'LINE', col: 'cost', sign: -1 },
    ],
  }),
  m({
    id: 'tax.day',
    w3: null,
    name: "VAT inside the day's sales",
    unit: 'UGX',
    formula:
      'Tax of the lines of closed bills, less tax given back by refunds that day (as GET /money/day-tax)',
    base: 'UGX',
    upIsGood: null,
    defaultCompare: 'The period before',
    drillTarget: 'Lines',
    permission: 'report:tax:vat',
    kind: 'sum',
    terms: [
      { fact: 'LINE', col: 'tax', sign: 1, paidOnly: true },
      { fact: 'REFUND', col: 'tax', sign: -1 },
    ],
  }),
  // T17 part 6: the parts the day's figures (report 1, day close, the digest) are made of.
  ...(
    [
      ['money.taken', 'Payments taken', ['%:COMPLETED', '%:REFUNDED']],
      ['money.taken_cash', 'Taken in cash', ['CASH:%:COMPLETED', 'CASH:%:REFUNDED']],
      ['money.taken_momo', 'Taken by mobile money', ['MOMO:%:COMPLETED', 'MOMO:%:REFUNDED']],
      ['money.taken_card', 'Taken by card', ['CARD:%:COMPLETED', 'CARD:%:REFUNDED']],
      [
        'money.taken_bank',
        'Taken by bank transfer',
        ['BANK_TRANSFER:%:COMPLETED', 'BANK_TRANSFER:%:REFUNDED'],
      ],
      [
        'money.taken_ccm',
        'Taken in cash, by card or mobile money',
        [
          'CASH:%:COMPLETED',
          'CARD:%:COMPLETED',
          'MOMO:%:COMPLETED',
          'CASH:%:REFUNDED',
          'CARD:%:REFUNDED',
          'MOMO:%:REFUNDED',
        ],
      ],
    ] as [string, string, string[]][]
  ).map(([id, name, method]) =>
    m({
      id,
      w3: null,
      name,
      unit: 'UGX',
      formula:
        'Payments taken that day (completed, or completed and refunded since), VAT in, before refunds',
      base: 'VAT in',
      upIsGood: true,
      defaultCompare: 'Usual weekday',
      drillTarget: 'Payments',
      permission: 'report:payments:method',
      kind: 'sum',
      terms: [{ fact: 'PAYMENT', col: 'amount', sign: 1, method }],
      dims: ['person', 'hour'],
    }),
  ),
  m({
    id: 'loss.refunds',
    w3: null,
    name: 'Refunds given',
    unit: 'UGX',
    formula: 'Refunds completed that day, VAT in',
    base: 'VAT in',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Refunds',
    permission: 'report:refunds',
    kind: 'sum',
    terms: [{ fact: 'REFUND', col: 'charged', sign: 1 }],
  }),
  m({
    id: 'loss.void_value',
    w3: null,
    name: 'Sent lines taken off',
    unit: 'UGX',
    formula: 'Price of every sent line taken off, one by one or with its whole bill, VAT in',
    base: 'VAT in',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Voids',
    permission: 'report:voids',
    kind: 'sum',
    terms: [{ fact: 'VOID', col: 'charged', sign: 1 }],
  }),
  m({
    id: 'loss.void_value_made',
    w3: null,
    name: 'Sent lines taken off after they were made',
    unit: 'UGX',
    formula: 'The same, only the lines the kitchen or the bar had made',
    base: 'VAT in',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Voids',
    permission: 'report:voids',
    kind: 'sum',
    terms: [{ fact: 'VOID', col: 'charged', sign: 1, method: ['%:MADE'] }],
  }),
  m({
    id: 'loss.void_lines',
    w3: null,
    name: 'Sent lines taken off, how many',
    unit: 'count',
    formula: 'Count of sent lines taken off',
    base: 'Lines',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Voids',
    permission: 'report:voids',
    kind: 'sum',
    terms: [{ fact: 'VOID', col: 'count', sign: 1 }],
  }),
  ...(
    [
      ['money.payments', 'Payments, every state', 'amount', [] as string[]],
      ['money.payments_n', 'Payments, how many', 'count', [] as string[]],
      ['money.completed', 'Payments completed and still standing', 'amount', ['%:COMPLETED']],
    ] as [string, string, 'amount' | 'count', string[]][]
  ).map(([id, name, col, method]) =>
    m({
      id,
      w3: null,
      name,
      unit: col === 'count' ? 'count' : 'UGX',
      formula: `${name}, by the day they were taken; split by method and state for report 4`,
      base: 'VAT in',
      upIsGood: null,
      defaultCompare: 'Usual weekday',
      drillTarget: 'Payments',
      permission: 'report:payments:method',
      kind: 'sum',
      terms: [{ fact: 'PAYMENT', col, sign: 1, ...(method.length ? { method } : {}) }],
      dims: ['person', 'hour'],
    }),
  ),
  m({
    id: 'sales.lines_charged',
    w3: null,
    name: 'What the lines brought in, VAT in',
    unit: 'UGX',
    formula:
      'Price of sent, unvoided lines of closed bills after discounts, VAT in, before refunds',
    base: 'VAT in',
    upIsGood: true,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Lines',
    permission: 'report:sales:by_staff',
    kind: 'sum',
    terms: [{ fact: 'LINE', col: 'charged', sign: 1 }],
  }),
  m({
    id: 'stock.waste_day',
    w3: null,
    name: "The day's waste",
    unit: 'UGX',
    formula: 'Value of stock thrown away, made again, or lost between stores (as report 1)',
    base: 'Cost',
    upIsGood: false,
    defaultCompare: 'Usual weekday',
    drillTarget: 'Stock movements',
    permission: 'report:stock:waste',
    kind: 'own',
    dims: ['person', 'hour'],
  }),
  ...(
    [
      ['money.tips', 'Tips taken', 'Tips taken that day, apart from sales'],
      ['money.tips_cash', 'Tips taken in cash', 'Tips taken in cash that day'],
      ['loss.walk_outs', 'Walked out', 'What was left unpaid on bills the guests walked out on'],
    ] as [string, string, string][]
  ).map(([id, name, formula]) =>
    m({
      id,
      w3: null,
      name,
      unit: 'UGX',
      formula,
      base: 'VAT in',
      upIsGood: id !== 'loss.walk_outs',
      defaultCompare: 'Usual weekday',
      drillTarget: id === 'loss.walk_outs' ? 'Bills' : 'Tips',
      permission: id === 'loss.walk_outs' ? 'report:voids' : 'report:payments:method',
      kind: 'own',
      dims: ['person', 'hour'],
    }),
  ),
];

const BY_ID = new Map([...REGISTER, ...PARTS].map((d) => [d.id, d]));

export function measureOf(id: string): MeasureDef | undefined {
  return BY_ID.get(id);
}

/** The measures summed from facts: the ones the kept totals and the nightly comparison cover. */
export const SUMMED = [...REGISTER, ...PARTS].filter((d) => d.kind === 'sum');
