import { Prisma } from '@prisma/client';

const Decimal = Prisma.Decimal;
type Decimal = Prisma.Decimal;

/**
 * T16A part 1: the one function that works out a bill. Lines in, everything out: subtotal,
 * discount, service charge, tax by rate, total. Nothing else in the API adds or takes away a
 * discount, a service charge or a tax (git grep in reports/T16A_REPORT.md).
 *
 * It is a function of the bill's final state only, so the order in which things happened
 * (a discount approved, a line added, a line voided) cannot change the result:
 *  - a discount counts only the lines that were on the bill when it was asked, each at most at
 *    the value it had then (S-33); what was ordered later keeps its price;
 *  - lines are sorted by `sortKey` inside the function, never taken in the order given.
 *
 * Laws (each a test in bill.spec.ts): the lines add up to the total; nothing is negative; the
 * result does not depend on the order of the lines or of the events that made them.
 *
 * Money: prices include VAT (V3-49). Shares and taxes are rounded to the currency's whole unit
 * (`places`, 0 for UGX). The tax of a line is its payable x rate / (100 + rate), worked out per
 * line, so the day's tax by rate is the sum of its lines.
 */

export type TaxTreatment = 'STANDARD' | 'ZERO' | 'EXEMPT';
/** What became of a line: sold, given to a guest (P-06), or a plate for staff (P-07). */
export type BillLineFate = 'SOLD' | 'ON_THE_HOUSE' | 'STAFF_FOOD';

export interface BillLineIn {
  id: string;
  /** Fixes "the last line" whatever order the lines come in: the line's creation time and id. */
  sortKey: string;
  /** Quantity x unit price, VAT inside; 0 for a gift or a staff plate (they are not charged). */
  gross: Decimal;
  /** The menu value of a gift or a staff plate, VAT inside. Ignored for a sold line. */
  menuValue?: Decimal | null;
  fate?: BillLineFate;
  ratePct: Decimal;
  treatment: TaxTreatment;
  voided?: boolean;
}

export interface BillDiscountIn {
  type: 'PERCENTAGE' | 'FIXED';
  value: Decimal;
  /** The lines on the bill when the discount was asked, with the value each had then. */
  lines: { id: string; value: Decimal }[];
}

export interface BillIn {
  lines: BillLineIn[];
  discount?: BillDiscountIn | null;
  serviceChargePct?: Decimal | null;
  /** False: the company is not registered for VAT on the bill's day; no tax is worked out. */
  vatRegistered: boolean;
  /** Decimal places of the currency's smallest unit used for shares and tax; 0 for UGX. */
  places?: number;
}

export interface BillLineOut {
  id: string;
  fate: BillLineFate;
  gross: Decimal;
  discountShare: Decimal;
  serviceShare: Decimal;
  /** What the guest pays for this line: gross - discount share + service share. */
  payable: Decimal;
  /** VAT inside the payable (a sold line) or inside the menu value (a gift, a staff plate). */
  tax: Decimal;
  /** The payable, or the menu value of a gift or staff plate, without its VAT. */
  net: Decimal;
  /** Whether the tax is owed: a sold line and a staff plate yes; a gift no (shown, not owed). */
  taxOwed: boolean;
  ratePct: Decimal;
  treatment: TaxTreatment;
}

export interface BillRateOut {
  ratePct: Decimal;
  treatment: TaxTreatment;
  /** Payables (and staff plates' values) of the lines at this rate, VAT inside. */
  gross: Decimal;
  net: Decimal;
  /** Tax owed at this rate. */
  tax: Decimal;
  /** Tax inside gifts at this rate: shown, not owed. */
  taxShownNotOwed: Decimal;
}

export interface BillOut {
  subtotal: Decimal;
  discount: Decimal;
  serviceCharge: Decimal;
  /** Tax inside the total (sold lines only). */
  tax: Decimal;
  total: Decimal;
  byRate: BillRateOut[];
  lines: BillLineOut[];
}

const ZERO = new Decimal(0);

function round(d: Decimal, places: number): Decimal {
  return d.toDecimalPlaces(places, Decimal.ROUND_HALF_UP);
}

function floor(d: Decimal, places: number): Decimal {
  return d.toDecimalPlaces(places, Decimal.ROUND_FLOOR);
}

/**
 * Shares `amount` over `weights` by value: every share but the last is rounded down, the last
 * takes the remainder. No share is ever above its own `cap` (when given): what the last line
 * cannot take goes back up the list. Shares are never negative.
 */
export function shareByValue(
  amount: Decimal,
  weights: Decimal[],
  places: number,
  caps?: Decimal[],
): Decimal[] {
  const n = weights.length;
  const out = weights.map(() => ZERO);
  if (n === 0 || amount.lte(0)) return out;
  const total = weights.reduce((s, w) => s.add(w), ZERO);
  if (total.lte(0)) return out;
  let given = ZERO;
  for (let i = 0; i < n - 1; i++) {
    let s = floor(amount.mul(weights[i]).div(total), places);
    if (caps && s.gt(caps[i])) s = caps[i];
    out[i] = s;
    given = given.add(s);
  }
  let rest = amount.sub(given);
  // the last line takes the remainder, then whatever it cannot hold goes back up the list
  for (let i = n - 1; i >= 0 && rest.gt(0); i--) {
    const room = caps ? caps[i].sub(out[i]) : rest;
    const take = Decimal.min(rest, room);
    if (take.gt(0)) {
      out[i] = out[i].add(take);
      rest = rest.sub(take);
    }
  }
  return out;
}

function taxInside(gross: Decimal, ratePct: Decimal, places: number): Decimal {
  if (gross.lte(0) || ratePct.lte(0)) return ZERO;
  return round(gross.mul(ratePct).div(ratePct.add(100)), places);
}

function rateKey(ratePct: Decimal, treatment: TaxTreatment) {
  return `${treatment}:${ratePct.toFixed(4)}`;
}

export function workOutBill(input: BillIn): BillOut {
  const places = input.places ?? 0;
  const lines = [...input.lines]
    .filter((l) => !l.voided)
    .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0));
  const fateOf = (l: BillLineIn): BillLineFate => l.fate ?? 'SOLD';
  const sold = lines.filter((l) => fateOf(l) === 'SOLD');
  const grossOf = (l: BillLineIn) => Decimal.max(l.gross, ZERO);

  // The discount: only the lines that were on the bill when it was asked, each at most at the
  // value it had then. A line voided since leaves the base; a line ordered since is not in it.
  const discountShare = new Map<string, Decimal>();
  let discount = ZERO;
  if (input.discount) {
    const askedValue = new Map(input.discount.lines.map((l) => [l.id, l.value]));
    const inBase = sold.filter((l) => askedValue.has(l.id));
    const weights = inBase.map((l) => Decimal.min(grossOf(l), askedValue.get(l.id)!));
    const base = weights.reduce((s, w) => s.add(w), ZERO);
    if (base.gt(0)) {
      const v = Decimal.max(input.discount.value, ZERO);
      discount =
        input.discount.type === 'PERCENTAGE'
          ? round(base.mul(Decimal.min(v, 100)).div(100), places)
          : Decimal.min(round(v, places), base);
      const shares = shareByValue(discount, weights, places, weights);
      inBase.forEach((l, i) => discountShare.set(l.id, shares[i]));
    }
  }

  // The service charge: a share of what is left after the discount, over every sold line.
  const pct = Decimal.max(input.serviceChargePct ?? ZERO, ZERO);
  const afterDiscount = sold.map((l) => grossOf(l).sub(discountShare.get(l.id) ?? ZERO));
  const afterTotal = afterDiscount.reduce((s, w) => s.add(w), ZERO);
  const serviceCharge = round(afterTotal.mul(pct).div(100), places);
  const serviceShares = shareByValue(serviceCharge, afterDiscount, places);
  const serviceShare = new Map(sold.map((l, i) => [l.id, serviceShares[i]]));

  const outLines: BillLineOut[] = lines.map((l) => {
    const fate = fateOf(l);
    const rate = input.vatRegistered && l.treatment === 'STANDARD' ? l.ratePct : ZERO;
    if (fate === 'SOLD') {
      const gross = grossOf(l);
      const d = discountShare.get(l.id) ?? ZERO;
      const s = serviceShare.get(l.id) ?? ZERO;
      const payable = gross.sub(d).add(s);
      const tax = taxInside(payable, rate, places);
      return {
        id: l.id,
        fate,
        gross,
        discountShare: d,
        serviceShare: s,
        payable,
        tax,
        net: payable.sub(tax),
        taxOwed: true,
        ratePct: l.ratePct,
        treatment: l.treatment,
      };
    }
    // A gift or a staff plate: charged nothing; its menu value and the tax inside it stay on
    // the line. A staff plate's tax is owed (P-07); a gift's is shown and not owed (P-06).
    const value = Decimal.max(l.menuValue ?? ZERO, ZERO);
    const tax = taxInside(value, rate, places);
    return {
      id: l.id,
      fate,
      gross: ZERO,
      discountShare: ZERO,
      serviceShare: ZERO,
      payable: ZERO,
      tax,
      net: value.sub(tax),
      taxOwed: fate === 'STAFF_FOOD',
      ratePct: l.ratePct,
      treatment: l.treatment,
    };
  });

  const byKey = new Map<string, BillRateOut>();
  for (const l of outLines) {
    const k = rateKey(l.ratePct, l.treatment);
    const r = byKey.get(k) ?? {
      ratePct: l.ratePct,
      treatment: l.treatment,
      gross: ZERO,
      net: ZERO,
      tax: ZERO,
      taxShownNotOwed: ZERO,
    };
    if (l.taxOwed) {
      r.gross = r.gross.add(l.fate === 'SOLD' ? l.payable : l.net.add(l.tax));
      r.net = r.net.add(l.net);
      r.tax = r.tax.add(l.tax);
    } else {
      r.taxShownNotOwed = r.taxShownNotOwed.add(l.tax);
    }
    byKey.set(k, r);
  }

  const soldOut = outLines.filter((l) => l.fate === 'SOLD');
  const sum = (f: (l: BillLineOut) => Decimal) => soldOut.reduce((s, l) => s.add(f(l)), ZERO);
  return {
    subtotal: sum((l) => l.gross),
    discount: sum((l) => l.discountShare),
    serviceCharge: sum((l) => l.serviceShare),
    tax: sum((l) => l.tax),
    total: sum((l) => l.payable),
    byRate: [...byKey.values()].sort((a, b) =>
      rateKey(a.ratePct, a.treatment) < rateKey(b.ratePct, b.treatment) ? -1 : 1,
    ),
    lines: outLines,
  };
}
