// T16B Done-when 7: one Saturday of 400 lines at two bars, a grill and a kitchen, each station on
// its own store. Each store's shelf equals its moves; each stock and cost figure of the register
// equals its rows; the day's cost of sales (the SALE moves) equals the cost frozen on its lines.
// Fictional cast only.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, P, Venue } from './support/t13-helpers';
import { assertDisposableEventDb } from './support/event-db-guard';
import { clock } from '../src/common/clock';
import { StockService } from '../src/modules/stock/stock.service';
import { SUMMED } from '../src/measures/register';

jest.setTimeout(900_000);

const SAT = '2026-12-26';
const K = (hhmm: string) => new Date(`${SAT}T${hhmm}:00+03:00`);
const PROOF = path.resolve(__dirname, '../../../reports/proof/T16B');
let w: T2World;
let v: Venue;
let owner: P, manager: P;
const waiters: P[] = [];
const out: string[] = [];

beforeAll(async () => {
  assertDisposableEventDb();
  w = await bootWorld();
  clock.set(() => K('16:00'));
  v = await freshVenue(w, 'T16B Saturday');
  owner = await v.person('Owner', 'Esther');
  manager = await v.person('Manager', 'Moses');
  for (const n of ['Samuel', 'Amina', 'Brenda', 'Joseph'])
    waiters.push(await v.person('Waiter', n));
});
afterAll(async () => {
  clock.reset();
  fs.mkdirSync(PROOF, { recursive: true });
  fs.writeFileSync(path.join(PROOF, 'done7_saturday.md'), out.join('\n') + '\n');
  await w?.app.close();
});

it('400 lines at two bars, a grill and a kitchen: shelf = moves, register = rows, cost of sales = line costs', async () => {
  const ctx = { organizationId: w.orgId, branchId: v.B };
  const stock = w.app.get(StockService);
  const store = (name: string) =>
    w.prisma.store.create({
      data: { orgId: w.orgId, branchId: v.B, name: `${name} ${w.run}`, kind: 'POINT' } as any,
    });
  const stores = {
    mainBar: await store('Main bar store'),
    rooftop: await store('Rooftop bar store'),
    grill: await store('Grill store'),
    kitchen: await store('Kitchen store'),
  };
  const st = (await w.http().get('/api/stations').set(v.as(manager.token))).body.stations;
  const bar = st.find((s: any) => s.code === 'BAR');
  const kitchen = st.find((s: any) => s.code === 'KITCHEN');
  await w
    .http()
    .patch(`/api/stations/${bar.id}`)
    .set(v.as(manager.token))
    .send({ name: 'Main bar', storeId: stores.mainBar.id });
  await w
    .http()
    .patch(`/api/stations/${kitchen.id}`)
    .set(v.as(manager.token))
    .send({ storeId: stores.kitchen.id });
  const rooftop = (
    await w
      .http()
      .post('/api/stations')
      .set(v.as(manager.token))
      .send({ name: 'Rooftop bar', kind: 'DRINKS', storeId: stores.rooftop.id })
  ).body;
  const grill = (
    await w
      .http()
      .post('/api/stations')
      .set(v.as(manager.token))
      .send({ name: 'Grill', kind: 'FOOD', storeId: stores.grill.id })
  ).body;
  expect([rooftop.id, grill.id].every(Boolean)).toBe(true);

  // Stock items with whole costs per base unit, so every value is exact.
  const inv = (name: string, unit: string, stockKind: string, costPerBase: number) =>
    w.prisma.inventoryItem.create({
      data: {
        orgId: w.orgId,
        branchId: v.B,
        name: `${name} ${w.run}`,
        unit,
        stockKind,
        costPerBase,
      } as any,
    });
  const lager = await inv('Lager', 'ml', 'VOLUME', 7);
  const gin = await inv('Gin', 'ml', 'VOLUME', 60);
  const tonic = await inv('Tonic', 'ml', 'VOLUME', 5);
  const beef = await inv('Beef', 'g', 'WEIGHT', 35);
  const goat = await inv('Goat', 'g', 'WEIGHT', 30);
  const rice = await inv('Rice', 'g', 'WEIGHT', 5);
  const beans = await inv('Beans', 'g', 'WEIGHT', 6);
  for (const s of [stores.mainBar, stores.rooftop])
    for (const i of [lager, gin, tonic])
      await stock.move(w.prisma as any, ctx, {
        storeId: s.id,
        inventoryItemId: i.id,
        amount: 200000,
        type: 'OPENING',
        refType: 'T16B Saturday',
      });
  for (const s of [stores.grill, stores.kitchen])
    for (const i of [beef, goat, rice, beans])
      await stock.move(w.prisma as any, ctx, {
        storeId: s.id,
        inventoryItemId: i.id,
        amount: 200000,
        type: 'OPENING',
        refType: 'T16B Saturday',
      });

  // Dishes, each sold by its recipe at its own station.
  const dish = async (
    name: string,
    price: number,
    stationId: string,
    station: string,
    itemType: string,
    rows: [any, number][],
  ) => {
    const d = await v.item(name, price, { stationId, station, itemType, soldAs: 'RECIPE' });
    for (const [i, amount] of rows)
      await w.prisma.recipeIngredient.create({
        data: {
          orgId: w.orgId,
          branchId: v.B,
          menuItemId: d.id,
          inventoryItemId: i.id,
          qtyPerUnit: amount,
          amountBase: amount,
          unit: i.unit,
        } as any,
      });
    return d;
  };
  const menu = [
    await dish('Lager 500', 6000, bar.id, 'BAR', 'DRINK', [[lager, 500]]),
    await dish('Gin and tonic', 14000, bar.id, 'BAR', 'DRINK', [
      [gin, 35],
      [tonic, 200],
    ]),
    await dish('Rooftop lager', 7000, rooftop.id, 'BAR', 'DRINK', [[lager, 500]]),
    await dish('Rooftop G&T', 15000, rooftop.id, 'BAR', 'DRINK', [
      [gin, 50],
      [tonic, 200],
    ]),
    await dish('Grilled beef', 38000, grill.id, 'KITCHEN', 'FOOD', [
      [beef, 250],
      [rice, 150],
    ]),
    await dish('Goat skewers', 30000, grill.id, 'KITCHEN', 'FOOD', [[goat, 200]]),
    await dish('Beans and rice', 15000, kitchen.id, 'KITCHEN', 'FOOD', [
      [beans, 180],
      [rice, 200],
    ]),
    await dish('Goat stew', 28000, kitchen.id, 'KITCHEN', 'FOOD', [
      [goat, 220],
      [rice, 180],
    ]),
  ];

  // The night: 40 bills of 10 lines each, four waiters, from 17:00.
  clock.set(() => K('17:00'));
  await openShifts(w, v, waiters);
  let lines = 0;
  for (let b = 0; b < 40; b++) {
    clock.set(() => new Date(K('17:00').getTime() + b * 6 * 60_000));
    const waiter = waiters[b % waiters.length];
    const t = await v.table(`SAT${b}`);
    const o = await w
      .http()
      .post('/api/pos/orders')
      .set(v.as(waiter.token))
      .send({ serviceType: 'DINE_IN', tableId: t.id });
    expect(o.status).toBe(201);
    for (let l = 0; l < 10; l++) {
      const item = menu[(b * 3 + l) % menu.length];
      const a = await w
        .http()
        .post(`/api/pos/orders/${o.body.id}/items`)
        .set(v.as(waiter.token))
        .send({ menuItemId: item.id, quantity: 1 + ((b + l) % 2) });
      expect(a.status).toBe(201);
      lines++;
    }
    const s = await w
      .http()
      .post(`/api/pos/orders/${o.body.id}/send`)
      .set(v.as(waiter.token))
      .send({});
    expect(s.status).toBeLessThan(300);
  }
  expect(lines).toBe(400);
  clock.set(() => K('23:30'));

  out.push(
    '# T16B Done-when 7: one Saturday of 400 lines',
    '',
    `Fresh venue, business day ${SAT}; written by test/t16b-saturday.e2e-spec.ts.`,
    '',
  );

  // 1. Each store's shelf equals its moves.
  out.push(
    '## Each shelf equals its moves',
    '',
    '| store | item | shelf | sum of moves | moves |',
    '|---|---|---:|---:|---:|',
  );
  let shelves = 0;
  for (const [name, s] of Object.entries(stores)) {
    const levels = await w.prisma.storeLevel.findMany({ where: { storeId: s.id } });
    for (const lv of levels) {
      const m = await w.prisma.stockMovement.aggregate({
        where: { storeId: s.id, inventoryItemId: lv.inventoryItemId },
        _sum: { amount: true },
        _count: true,
      });
      const itemName = (
        await w.prisma.inventoryItem.findUniqueOrThrow({ where: { id: lv.inventoryItemId } })
      ).name;
      expect([name, itemName, lv.onHand]).toEqual([name, itemName, m._sum.amount ?? 0]);
      out.push(
        `| ${name} | ${itemName.replace(` ${w.run}`, '')} | ${lv.onHand} | ${m._sum.amount} | ${m._count} |`,
      );
      shelves++;
    }
  }
  expect(shelves).toBe(14);
  // Each bar's drinks left its own store; the grill's and the kitchen's food theirs.
  for (const s of Object.values(stores)) {
    const sales = await w.prisma.stockMovement.count({ where: { storeId: s.id, type: 'SALE' } });
    expect(sales).toBeGreaterThan(0);
  }

  // 2. The register: each stock and cost figure of the day equals its rows.
  out.push(
    '',
    '## Each figure of the register equals its rows',
    '',
    '| measure | figure | sum of rows | rows |',
    '|---|---:|---:|---:|',
  );
  let compared = 0;
  for (const m of SUMMED.filter(
    (x) =>
      x.id.startsWith('stock.') ||
      x.id.startsWith('cost.') ||
      x.id === 'profit.gross_est' ||
      x.id === 'menu.units',
  )) {
    const f = await w
      .http()
      .get(`/api/measures/${m.id}`)
      .query({ day: SAT })
      .set(v.as(owner.token));
    const r = await w
      .http()
      .get(`/api/measures/${m.id}/rows`)
      .query({ day: SAT, limit: '5000' })
      .set(v.as(owner.token));
    expect([m.id, f.status, r.status]).toEqual([m.id, 200, 200]);
    if (f.body.status !== 'ok') {
      out.push(`| ${m.id} | ${f.body.status} | | |`);
      continue;
    }
    expect([m.id, r.body.sum]).toEqual([m.id, f.body.value]);
    const own = r.body.rows.reduce(
      (s: number, x: { value: string }) => s + Math.round(Number(x.value) * 100),
      0,
    );
    expect([m.id, own]).toEqual([m.id, Math.round(Number(f.body.value) * 100)]);
    out.push(`| ${m.id} | ${f.body.value} | ${r.body.sum} | ${r.body.count} |`);
    compared++;
  }
  expect(compared).toBeGreaterThan(2);

  // 3. The day's cost of sales equals the cost on its lines.
  const moves = await w.prisma.stockMovement.aggregate({
    where: { branchId: v.B, type: 'SALE', businessDay: SAT },
    _sum: { value: true },
    _count: true,
  });
  const lineCost = await w.prisma.orderItem.aggregate({
    where: { order: { branchId: v.B }, sentAt: { not: null }, voidedAt: null },
    _sum: { costTotal: true },
    _count: true,
  });
  const costOfSales = Number(moves._sum.value ?? 0) * -1;
  const atSend = (
    await w.http().get('/api/measures/cost.at_send').query({ day: SAT }).set(v.as(owner.token))
  ).body.value;
  out.push(
    '',
    '## The day’s cost of sales equals the cost on its lines',
    '',
    `- SALE moves on ${SAT}: ${moves._count} rows, cost of sales ${costOfSales.toFixed(2)}`,
    `- the cost frozen on the ${lineCost._count} sent lines: ${Number(lineCost._sum.costTotal).toFixed(2)}`,
    `- the register's cost.at_send for the day: ${atSend}`,
  );
  expect(lineCost._count).toBe(400);
  expect(costOfSales.toFixed(2)).toBe(Number(lineCost._sum.costTotal).toFixed(2));
  expect(Number(atSend).toFixed(2)).toBe(costOfSales.toFixed(2));
});
