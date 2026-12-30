import { Prisma } from '@prisma/client';
import { BillIn, BillLineIn, shareByValue, workOutBill } from './bill';

const D = (v: string | number) => new Prisma.Decimal(v);

// A small seeded generator (no new dependency), so a failing bill can be found again.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RATES: [string, BillLineIn['treatment']][] = [
  ['18', 'STANDARD'],
  ['0', 'ZERO'],
  ['0', 'EXEMPT'],
];

function randomBill(r: () => number): BillIn {
  const n = 1 + Math.floor(r() * 9);
  const lines: BillLineIn[] = [];
  for (let i = 0; i < n; i++) {
    const [rate, treatment] = RATES[Math.floor(r() * RATES.length)];
    const fateRoll = r();
    const fate = fateRoll < 0.08 ? 'ON_THE_HOUSE' : fateRoll < 0.14 ? 'STAFF_FOOD' : 'SOLD';
    const unit = (1 + Math.floor(r() * 120)) * 500;
    const qty = 1 + Math.floor(r() * 4);
    lines.push({
      id: `l${i}`,
      sortKey: `2026-12-28T20:${String(10 + i).padStart(2, '0')}:00.000Z#l${i}`,
      gross: fate === 'SOLD' ? D(unit * qty) : D(0),
      menuValue: fate === 'SOLD' ? null : D(unit * qty),
      fate,
      ratePct: D(rate),
      treatment,
      voided: r() < 0.1,
    });
  }
  const asked = lines.filter(() => r() < 0.7);
  const discount =
    r() < 0.6 && asked.length
      ? {
          type: (r() < 0.5 ? 'PERCENTAGE' : 'FIXED') as 'PERCENTAGE' | 'FIXED',
          value: r() < 0.5 ? D(1 + Math.floor(r() * 60)) : D(Math.floor(r() * 90000)),
          // the value a line had when the discount was asked: sometimes more was added since
          lines: asked.map((l) => ({ id: l.id, value: r() < 0.2 ? l.gross.div(2).floor() : l.gross })),
        }
      : null;
  return {
    lines,
    discount,
    serviceChargePct: r() < 0.5 ? D([0, 5, 10, 12.5][Math.floor(r() * 4)]) : D(0),
    vatRegistered: r() < 0.9,
  };
}

function shuffle<T>(a: T[], r: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const sum = (xs: Prisma.Decimal[]) => xs.reduce((s, x) => s.add(x), D(0));

describe('workOutBill: the laws', () => {
  it('500 random bills: lines add up to the total, nothing is negative, order changes nothing', () => {
    const r = rng(20261228);
    for (let k = 0; k < 500; k++) {
      const bill = randomBill(r);
      const out = workOutBill(bill);
      const sold = out.lines.filter((l) => l.fate === 'SOLD');

      // the lines add up to the total, and the total is subtotal - discount + service charge
      expect(sum(sold.map((l) => l.payable)).equals(out.total)).toBe(true);
      expect(out.subtotal.sub(out.discount).add(out.serviceCharge).equals(out.total)).toBe(true);
      expect(sum(sold.map((l) => l.tax)).equals(out.tax)).toBe(true);
      // the tax by rate is the sum of the lines at that rate
      expect(sum(out.byRate.map((b) => b.tax)).equals(sum(out.lines.filter((l) => l.taxOwed).map((l) => l.tax)))).toBe(true);
      // whole shillings
      for (const l of out.lines) {
        for (const v of [l.payable, l.tax, l.discountShare, l.serviceShare, l.net])
          expect(v.isInteger()).toBe(true);
      }
      // nothing is negative, and no line is discounted below zero
      for (const v of [out.subtotal, out.discount, out.serviceCharge, out.tax, out.total])
        expect(v.gte(0)).toBe(true);
      for (const l of out.lines) {
        for (const v of [l.gross, l.discountShare, l.serviceShare, l.payable, l.tax, l.net])
          expect(v.gte(0)).toBe(true);
        expect(l.discountShare.lte(l.gross)).toBe(true);
      }
      // a line that is not taxed carries no tax
      for (const l of out.lines)
        if (l.treatment !== 'STANDARD' || !bill.vatRegistered) expect(l.tax.isZero()).toBe(true);

      // the same bill in another order gives the same result, line by line
      for (let p = 0; p < 3; p++) {
        const again = workOutBill({
          ...bill,
          lines: shuffle(bill.lines, r),
          discount: bill.discount
            ? { ...bill.discount, lines: shuffle(bill.discount.lines, r) }
            : null,
        });
        expect(again.total.equals(out.total)).toBe(true);
        expect(again.tax.equals(out.tax)).toBe(true);
        const byId = new Map(again.lines.map((l) => [l.id, l]));
        for (const l of out.lines) {
          const m = byId.get(l.id)!;
          expect(m.payable.equals(l.payable)).toBe(true);
          expect(m.tax.equals(l.tax)).toBe(true);
        }
      }
    }
  });

  it('events in any order (approve, add, void) give the same bill', () => {
    // The state after the events is what the function reads; the events only make the state.
    // Each event below is applied to a copy in every one of the 6 orders.
    type State = { lines: BillLineIn[]; discount: BillIn['discount'] };
    const base: BillLineIn[] = [
      { id: 'a', sortKey: '1#a', gross: D(64000), ratePct: D(18), treatment: 'STANDARD' },
      { id: 'b', sortKey: '2#b', gross: D(48000), ratePct: D(18), treatment: 'STANDARD' },
      { id: 'c', sortKey: '3#c', gross: D(12000), ratePct: D(0), treatment: 'EXEMPT' },
    ];
    // the discount was asked on a, b and c, at the values they had then
    const asked = { type: 'PERCENTAGE' as const, value: D(10), lines: base.map((l) => ({ id: l.id, value: l.gross })) };
    const events: Record<string, (s: State) => State> = {
      approve: (s) => ({ ...s, discount: asked }),
      add: (s) => ({
        ...s,
        lines: [...s.lines, { id: 'd', sortKey: '4#d', gross: D(10000), ratePct: D(18), treatment: 'STANDARD' }],
      }),
      void: (s) => ({ ...s, lines: s.lines.map((l) => (l.id === 'c' ? { ...l, voided: true } : l)) }),
    };
    const orders = [
      ['approve', 'add', 'void'],
      ['approve', 'void', 'add'],
      ['add', 'approve', 'void'],
      ['add', 'void', 'approve'],
      ['void', 'approve', 'add'],
      ['void', 'add', 'approve'],
    ];
    const totals = orders.map((o) => {
      const s = o.reduce((st, e) => events[e](st), { lines: base, discount: null } as State);
      return workOutBill({ ...s, serviceChargePct: D(10), vatRegistered: true });
    });
    for (const t of totals) {
      expect(t.total.equals(totals[0].total)).toBe(true);
      expect(t.tax.equals(totals[0].tax)).toBe(true);
    }
    // 10 % of a and b only (c voided, d ordered after): 11,200
    expect(totals[0].discount.toFixed(0)).toBe('11200');
    // d keeps its price
    expect(totals[0].lines.find((l) => l.id === 'd')!.discountShare.isZero()).toBe(true);
  });
});

describe('workOutBill: the rules', () => {
  it('prices include VAT: 118,000 at 18 % holds 18,000', () => {
    const out = workOutBill({
      lines: [{ id: 'x', sortKey: '1', gross: D(118000), ratePct: D(18), treatment: 'STANDARD' }],
      vatRegistered: true,
    });
    expect(out.tax.toFixed(0)).toBe('18000');
    expect(out.lines[0].net.toFixed(0)).toBe('100000');
  });

  it('not registered for VAT: no tax at all', () => {
    const out = workOutBill({
      lines: [{ id: 'x', sortKey: '1', gross: D(118000), ratePct: D(18), treatment: 'STANDARD' }],
      vatRegistered: false,
    });
    expect(out.tax.isZero()).toBe(true);
    expect(out.total.toFixed(0)).toBe('118000');
  });

  it('a gift keeps its value and tax, shown and not owed; a staff plate owes its tax', () => {
    const out = workOutBill({
      lines: [
        { id: 'g', sortKey: '1', gross: D(0), menuValue: D(59000), fate: 'ON_THE_HOUSE', ratePct: D(18), treatment: 'STANDARD' },
        { id: 's', sortKey: '2', gross: D(0), menuValue: D(11800), fate: 'STAFF_FOOD', ratePct: D(18), treatment: 'STANDARD' },
      ],
      vatRegistered: true,
    });
    expect(out.total.isZero()).toBe(true);
    const g = out.lines.find((l) => l.id === 'g')!;
    expect(g.tax.toFixed(0)).toBe('9000');
    expect(g.taxOwed).toBe(false);
    const s = out.lines.find((l) => l.id === 's')!;
    expect(s.tax.toFixed(0)).toBe('1800');
    expect(s.taxOwed).toBe(true);
    expect(out.byRate[0].tax.toFixed(0)).toBe('1800');
    expect(out.byRate[0].taxShownNotOwed.toFixed(0)).toBe('9000');
  });

  it('a discount or service charge is shared by value and the last line takes the remainder', () => {
    expect(shareByValue(D(100), [D(1), D(1), D(1)], 0).map((d) => d.toFixed(0))).toEqual(['33', '33', '34']);
    // the last line never holds more than its cap; the rest goes back up the list
    expect(shareByValue(D(10), [D(9), D(1)], 0, [D(9), D(1)]).map((d) => d.toFixed(0))).toEqual(['9', '1']);
    expect(shareByValue(D(7), [D(5), D(5), D(1)], 0, [D(5), D(5), D(1)]).map((d) => d.toFixed(0))).toEqual(['3', '3', '1']);
  });

  it('a fixed discount is never more than what it was asked on', () => {
    const out = workOutBill({
      lines: [{ id: 'a', sortKey: '1', gross: D(5000), ratePct: D(18), treatment: 'STANDARD' }],
      discount: { type: 'FIXED', value: D(9000), lines: [{ id: 'a', value: D(5000) }] },
      vatRegistered: true,
    });
    expect(out.discount.toFixed(0)).toBe('5000');
    expect(out.total.isZero()).toBe(true);
  });
});
