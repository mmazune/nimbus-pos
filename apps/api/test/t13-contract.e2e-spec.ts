// T13 — no existing answer lost a field (T13 Done-when 4).
// The key paths of T9's new answers were recorded at T9's head (product code of 3cf8f80, the
// review commit 7505a2d), before any T13 product change, into test/fixtures/t9-answer-shapes.json
// (T13_RECORD=1 writes it). This test asks the same questions today and fails if any recorded
// key path is missing. New keys are fine. T6's answers stay held by t9-contract.
import * as fs from 'fs';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith } from './support/t13-helpers';

jest.setTimeout(240000);

const FIXTURE = path.join(__dirname, 'fixtures', 't9-answer-shapes.json');
const RECORD = process.env.T13_RECORD === '1';

function keyPaths(v: unknown, prefix = ''): string[] {
  const out = new Set<string>();
  const walk = (x: unknown, p: string) => {
    if (Array.isArray(x)) {
      for (const el of x) walk(el, `${p}[]`);
    } else if (x && typeof x === 'object') {
      for (const [k, val] of Object.entries(x as Record<string, unknown>)) {
        const q = p ? `${p}.${k}` : k;
        out.add(q);
        walk(val, q);
      }
    }
  };
  walk(v, prefix);
  return [...out].sort();
}

let w: T2World;
const shapes: Record<string, string[]> = {};

beforeAll(async () => {
  w = await bootWorld();
});
afterAll(async () => w?.app.close());

it("T9's answers keep every field they had at T9's head", async () => {
  const v = await freshVenue(w, 'Contract');
  const manager = await v.person('Manager', 'Shape');
  const waiter = await v.person('Waiter', 'Tendo');
  const cashier = await v.person('Cashier', 'Umar');
  await openShifts(w, v, [waiter, cashier]);
  const http = () => w.http();
  const keep = (name: string, body: unknown) => (shapes[name] = keyPaths(body));
  const get = async (url: string, token = manager.token) =>
    (await http().get(url).set(v.as(token))).body;

  const dish = await v.item('T13 Shape Dish', 20000);
  const o = await orderWith(w, v, waiter, (await v.table('SH')).id, [[dish.id, 1]]);
  const pend = await http()
    .post(`/api/pos/orders/${o.orderId}/payments/pending`)
    .set(v.as(cashier.token))
    .send({ amount: '10000' });
  keep('POST /api/pos/orders/:id/payments/pending', pend.body);
  keep(
    'POST /api/payments/:id/confirm-pending',
    (
      await http()
        .post(`/api/payments/${pend.body.id}/confirm-pending`)
        .set(v.as(cashier.token))
        .send({ reference: `MP-SHAPE-${w.run}` })
    ).body,
  );
  const o2 = await orderWith(w, v, waiter, (await v.table('SH2')).id, [], false);
  keep(
    'POST /api/pos/orders/:id/open-item',
    (
      await http()
        .post(`/api/pos/orders/${o2.orderId}/open-item`)
        .set(v.as(waiter.token))
        .send({ name: 'Cake cutting', price: '5000' })
    ).body,
  );

  keep('GET /api/alerts/mine', await get('/api/alerts/mine'));
  keep('GET /api/alerts/needs-you', await get('/api/alerts/needs-you'));
  keep('GET /api/alerts/counts', await get('/api/alerts/counts'));
  keep('GET /api/alerts/kinds', await get('/api/alerts/kinds'));
  keep('GET /api/menu/availability/stock', await get('/api/menu/availability/stock', waiter.token));
  keep('GET /api/stock/servings-left', await get(`/api/stock/servings-left?menuItemId=${dish.id}`));
  keep('GET /api/stock/count-tasks', await get('/api/stock/count-tasks?status=OPEN'));
  keep('GET /api/cost/items', await get('/api/cost/items'));
  keep('GET /api/cost/no-cost', await get('/api/cost/no-cost'));
  keep('GET /api/report-book', await get('/api/report-book'));
  for (const k of [
    'day',
    'payments-by-method',
    'sales-by-waiter',
    'voids',
    'discounts',
    'exceptions',
  ]) {
    keep(`GET /api/report-book/${k}`, await get(`/api/report-book/${k}`));
  }
  keep('GET /api/day-close', await get('/api/day-close'));
  keep('GET /api/happy-hours', await get('/api/happy-hours'));
  keep(
    'GET /api/approval-requests?scope=mine',
    await get('/api/approval-requests?scope=mine', waiter.token),
  );
  keep('GET /api/pos/orders/:id', await get(`/api/pos/orders/${o.orderId}`));

  if (RECORD) {
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, JSON.stringify(shapes, null, 2) + '\n');
    return;
  }
  const before: Record<string, string[]> = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  const lost: string[] = [];
  for (const [name, keys] of Object.entries(before)) {
    const now = new Set(shapes[name] ?? []);
    for (const k of keys) if (!now.has(k)) lost.push(`${name}: ${k}`);
  }
  expect(lost).toEqual([]);
});
