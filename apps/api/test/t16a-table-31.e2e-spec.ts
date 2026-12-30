import * as fs from 'fs';
import * as path from 'path';
import { Prisma } from '@prisma/client';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';

/**
 * T16A Done-when 1: the real case, as one end-to-end test. Table 31, four guests, a bill of
 * UGX 202,000. A 10 % discount is approved after the bill was printed, one more beer is ordered,
 * and it is paid half in cash and half by MTN with the digits 4417. Afterwards the API says: how
 * much of it was VAT, line by line; what each guest spent; what it cost us; who allowed the
 * discount and on what; and whether 4417 was already used for another bill tonight.
 * Its numbers are written to reports/proof/T16A/table31_<run>.json for the report.
 */
jest.setTimeout(240000);

const D = (v: Prisma.Decimal | string | number | null) => new Prisma.Decimal(v ?? 0);

let w: T2World;
let v: Venue;
let waiter: P;
let cashier: P;
let manager: P;
let supervisor: P;
let supervisorPin: string;

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'TABLE31');
  waiter = await v.person('Waiter', 'Brenda');
  cashier = await v.person('Cashier', 'Okello');
  manager = await v.person('Manager', 'Achieng');
  supervisor = await v.person('Supervisor', 'Wasswa');
  supervisorPin = await v.pinFor(supervisor, manager);
  await openShifts(w, v, [waiter, cashier]);
});

afterAll(async () => {
  await w?.app.close();
});

it('table 31: four guests, a discount after the bill, one more beer, half cash and half MTN 4417', async () => {
  const http = () => w.http();
  // The shelf: a bottle of beer costs 3,200 (3.2 a base unit, 1,000 base units a bottle).
  const shelf = await w.prisma.inventoryItem.create({
    data: {
      orgId: w.orgId,
      branchId: v.B,
      name: `Beer bottle ${w.run}`,
      unit: 'bottle',
      stockKind: 'COUNT',
      costPerBase: '3.2',
    } as any,
  });
  const beer = await v.item('Nile beer', 7000, {
    itemType: 'DRINK',
    station: 'BAR',
    soldAs: 'AS_BOUGHT',
    stockItemId: shelf.id,
  });
  const fish = await v.item('Whole tilapia', 68000);
  const goat = await v.item('Goat stew', 45000);
  const luwombo = await v.item('Chicken luwombo', 38000);
  const chips = await v.item('Chips', 12000);
  const juice = await v.item('Passion juice', 9000, { itemType: 'DRINK', station: 'BAR' });
  const table = await v.table('31');

  const o = await http()
    .post('/api/pos/orders')
    .set(v.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: table.id, guestCount: 4 });
  expect(o.status).toBe(201);
  const orderId: string = o.body.id;
  const add = async (menuItemId: string, quantity: number, guest: number) => {
    const a = await http()
      .post(`/api/pos/orders/${orderId}/items`)
      .set(v.as(waiter.token))
      .send({ menuItemId, quantity, guest });
    expect(a.status).toBe(201);
    return a.body.id as string;
  };
  // 68,000 + 45,000 + 38,000 + 12,000 + 3 x 7,000 + 2 x 9,000 = 202,000
  await add(fish.id, 1, 1);
  await add(goat.id, 1, 2);
  await add(luwombo.id, 1, 3);
  await add(chips.id, 1, 4);
  await add(beer.id, 3, 1);
  await add(juice.id, 2, 4);
  expect((await http().post(`/api/pos/orders/${orderId}/send`).set(v.as(waiter.token)).send({})).status).toBe(200);
  const before = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  expect(D(before.total).toFixed(0)).toBe('202000');

  // The bill is printed.
  const printed = await http().post(`/api/pos/orders/${orderId}/bill/print`).set(v.as(waiter.token)).send({});
  expect([200, 201]).toContain(printed.status);

  // A 10 % discount is asked, and a manager approves it after the bill was printed.
  const ask = await http()
    .post(`/api/pos/orders/${orderId}/discounts`)
    .set(v.as(waiter.token))
    .send({ type: 'PERCENTAGE', value: 10, reason: 'Regulars, the manager agreed' });
  expect(ask.status).toBe(201);
  expect(ask.body.status).toBe('PENDING');
  const ok = await http().post(`/api/pos/discounts/${ask.body.id}/approve`).set(v.as(manager.token)).send({});
  expect([200, 201]).toContain(ok.status);

  // One more beer is ordered: it keeps its price (S-33).
  const lastBeer = await add(beer.id, 1, 2);
  expect((await http().post(`/api/pos/orders/${orderId}/send`).set(v.as(waiter.token)).send({})).status).toBe(200);

  const bill = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  expect(D(bill.discount).toFixed(0)).toBe('20200');
  expect(D(bill.total).toFixed(0)).toBe('188800'); // 202,000 - 20,200 + 7,000
  const beerLine = bill.items.find((i) => i.id === lastBeer)!;
  expect(D(beerLine.discountShare).toFixed(0)).toBe('0');
  expect(D(beerLine.payable).toFixed(0)).toBe('7000');

  // Paid half in cash and half by MTN, digits 4417, seen on the venue's phone.
  const half = D(bill.total).div(2).toDecimalPlaces(0, Prisma.Decimal.ROUND_FLOOR);
  const rest = D(bill.total).sub(half);
  const pay = await http()
    .post(`/api/pos/orders/${orderId}/close`)
    .set(v.as(cashier.token))
    .send({
      payments: [
        { method: 'CASH', amount: half.toFixed(2) },
        { method: 'MOMO', amount: rest.toFixed(2), last4: '4417', network: 'MTN', seen: 'SEEN' },
      ],
    });
  expect(pay.status).toBe(200);

  const paid = await w.prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: { include: { menuItem: { select: { name: true } } } }, payments: true },
  });
  expect(paid.status).toBe('CLOSED');
  expect(paid.paidById).toBe(cashier.userId);
  expect(paid.guestCount).toBe(4);
  expect(paid.tradingDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  // 1. VAT, line by line: 18/118 of what each line pays, the lines add up to the bill.
  const lines = paid.items.filter((i) => !i.voidedAt);
  let vat = D(0);
  let payable = D(0);
  for (const l of lines) {
    expect(l.taxFrozenAt).not.toBeNull();
    expect(D(l.taxRatePct).toFixed(2)).toBe('18.00');
    expect(D(l.taxAmount).toFixed(0)).toBe(D(l.payable).mul(18).div(118).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0));
    expect(D(l.netAmount).add(D(l.taxAmount)).toFixed(0)).toBe(D(l.payable).toFixed(0));
    vat = vat.add(D(l.taxAmount));
    payable = payable.add(D(l.payable));
  }
  expect(payable.toFixed(0)).toBe(D(paid.total).toFixed(0));
  expect(vat.toFixed(0)).toBe(D(paid.tax).toFixed(0));

  // Part 9: the receipt says the VAT by rate, the same as the lines.
  const receipt = await http().get(`/api/receipts/${orderId}`).set(v.as(cashier.token));
  expect(receipt.status).toBe(200);
  expect(receipt.body.totals.taxByRate).toEqual([{ ratePct: '18', tax: D(paid.tax).toFixed(2) }]);

  // 2. What each guest spent.
  const byGuest = new Map<number, Prisma.Decimal>();
  for (const l of lines) byGuest.set(l.guest ?? 0, (byGuest.get(l.guest ?? 0) ?? D(0)).add(D(l.payable)));
  expect([...byGuest.keys()].sort()).toEqual([1, 2, 3, 4]);
  expect([...byGuest.values()].reduce((s, x) => s.add(x), D(0)).toFixed(0)).toBe(D(paid.total).toFixed(0));

  // 3. What it cost us: the beers by the shelf (3,200 a bottle), known; a dish with no recipe says
  // "not known" and is never 0.
  const beers = lines.filter((l) => l.menuItemId === beer.id);
  for (const b of beers) {
    expect(b.costState).toBe('KNOWN');
    expect(D(b.costTotal).toFixed(0)).toBe(String(3200 * b.quantity));
    expect(b.soldSectionId).not.toBeNull();
    expect(b.madeSectionId).not.toBeNull();
    expect(b.sentById).toBe(waiter.userId);
  }
  for (const d of lines.filter((l) => l.menuItemId !== beer.id && l.menuItemId !== juice.id)) {
    expect(d.costState).toBe('NOT_KNOWN');
    expect(d.costTotal).toBeNull();
  }
  // Every margin is on the price without VAT.
  for (const b of beers) {
    expect(D(b.marginTotal).toFixed(0)).toBe(D(b.netAmount).sub(D(b.costTotal)).toFixed(0));
  }

  // 4. Who allowed the discount, and on what: the lines on the bill when it was asked.
  const disc = await w.prisma.discount.findUniqueOrThrow({ where: { id: ask.body.id }, include: { lines: true } });
  expect(disc.approvedById).toBe(manager.userId);
  expect(D(disc.baseAmount).toFixed(0)).toBe('202000');
  expect(disc.lines.map((l) => l.orderItemId)).not.toContain(lastBeer);
  expect(disc.lines).toHaveLength(6);

  // 5. Was 4417 already used for another bill tonight? Asked now: once, for this bill.
  const used = await http().get('/api/pos/digits/4417').set(v.as(cashier.token));
  expect(used.status).toBe(200);
  expect(used.body.used).toBe(true);
  expect(used.body.uses).toHaveLength(1);
  expect(used.body.uses[0].for).toBe(`bill ${paid.orderNumber}`);
  const momo = paid.payments.find((p) => p.method === 'MOMO')!;
  expect(momo.momoLast4).toBe('4417');
  expect(momo.seen).toBe('SEEN');
  expect(momo.seenById).toBe(cashier.userId);
  expect(momo.payerPhone).toBeNull();

  // ... and a second bill tonight with 4417 is refused and told who used it and for what,
  // until a named second person lets it through.
  const other = await http()
    .post('/api/pos/orders')
    .set(v.as(waiter.token))
    .send({ serviceType: 'DINE_IN', tableId: (await v.table('32')).id });
  await http().post(`/api/pos/orders/${other.body.id}/items`).set(v.as(waiter.token)).send({ menuItemId: chips.id, quantity: 1 });
  await http().post(`/api/pos/orders/${other.body.id}/send`).set(v.as(waiter.token)).send({});
  const again = await http()
    .post(`/api/pos/orders/${other.body.id}/close`)
    .set(v.as(cashier.token))
    .send({ payments: [{ method: 'MOMO', amount: '12000.00', last4: '4417', network: 'AIRTEL', seen: 'SEEN' }] });
  expect(again.status).toBe(409);
  expect(again.body.code ?? again.body.message?.code).toBeDefined();
  const refusal = again.body.message && typeof again.body.message === 'object' ? again.body.message : again.body;
  expect(refusal.code).toBe('DIGITS_USED_TODAY');
  expect(refusal.usedFor).toBe(`bill ${paid.orderNumber}`);
  const through = await http()
    .post(`/api/pos/orders/${other.body.id}/close`)
    .set(v.as(cashier.token))
    .send({
      payments: [
        { method: 'MOMO', amount: '12000.00', last4: '4417', network: 'AIRTEL', seen: 'SEEN', secondPersonPin: supervisorPin },
      ],
    });
  expect(through.status).toBe(200);
  const claims = await w.prisma.digitClaim.findMany({ where: { branchId: v.B, last4: '4417' }, orderBy: { claimNo: 'asc' } });
  expect(claims.map((c) => c.claimNo)).toEqual([1, 2]);
  expect(claims[1].letThroughById).toBe(supervisor.userId);

  // The numbers, for the report.
  const out = {
    run: w.run,
    order: paid.orderNumber,
    guests: paid.guestCount,
    tradingDay: paid.tradingDay,
    subtotal: D(paid.subtotal).toFixed(0),
    discount: D(paid.discount).toFixed(0),
    total: D(paid.total).toFixed(0),
    vat: D(paid.tax).toFixed(0),
    lines: lines
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((l) => ({
        item: l.menuItem.name.replace(` ${w.run}`, ''),
        guest: l.guest,
        qty: l.quantity,
        gross: D(l.subtotal).toFixed(0),
        discount: D(l.discountShare).toFixed(0),
        payable: D(l.payable).toFixed(0),
        vat: D(l.taxAmount).toFixed(0),
        net: D(l.netAmount).toFixed(0),
        cost: l.costTotal === null ? 'not known' : D(l.costTotal).toFixed(0),
        costState: l.costState,
      })),
    byGuest: Object.fromEntries([...byGuest.entries()].map(([g, x]) => [g, x.toFixed(0)])),
    payments: paid.payments.map((p) => ({ method: p.method, amount: D(p.amount).toFixed(0), last4: p.momoLast4, seen: p.seen })),
    discountAllowedBy: 'Manager (test person)',
    discountOn: { base: D(disc.baseAmount).toFixed(0), lines: disc.lines.length },
    digits4417: used.body.uses.map((u: any) => ({ for: u.for, amount: u.amount })),
    secondBillWith4417: { refused: again.status, thenLetThroughBySecondPerson: through.status },
  };
  const dir = path.resolve(__dirname, '../../../reports/proof/T16A');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `table31_${w.run}.json`), JSON.stringify(out, null, 2));
});
