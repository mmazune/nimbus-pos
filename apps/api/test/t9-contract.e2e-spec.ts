// No existing answer lost a field (T9 Done-when 4).
// The key paths of the documented answers were recorded at an earlier head, before any later
// product change, into test/fixtures/t6-answer-shapes.json (T9_RECORD=1 writes it). This test
// asks the same questions today and fails if any recorded key path is missing. New keys are fine.
import * as fs from 'fs';
import * as path from 'path';
import {
  bootWorld,
  T2World,
  makeItem,
  makeTable,
  ensureShift,
  openOrder,
} from './support/t2-helpers';
import { makeEmployee, givePin, paidOrder } from './support/t6-helpers';

jest.setTimeout(240000);

const FIXTURE = path.join(__dirname, 'fixtures', 't6-answer-shapes.json');
const RECORD = process.env.T9_RECORD === '1';

/** Every key path in a JSON value; arrays contribute the union of their elements' paths. */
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

it('the documented answers keep every field they had when they were recorded', async () => {
  const manager = await makeEmployee(w, 'Manager', 'Shape');
  const waiter = await makeEmployee(w, 'Waiter', 'Tendo');
  const cashier = await makeEmployee(w, 'Cashier', 'Umar');
  const supervisor = await makeEmployee(w, 'Supervisor', 'Vera');
  await givePin(w, supervisor.userId);
  await ensureShift(w, waiter.token);
  await ensureShift(w, cashier.token);
  const http = () => w.http();
  const item = await makeItem(w, 'T9 Shape Dish', 20000, 'KITCHEN');
  const table = await makeTable(w, 'T9-SH');
  const keep = (name: string, body: unknown) => (shapes[name] = keyPaths(body));

  const o = await openOrder(w, waiter.token, table.id);
  keep(
    'POST /api/pos/orders',
    (await http().get(`/api/pos/orders/${o}`).set(w.as(waiter.token))).body,
  );
  const add = await http()
    .post(`/api/pos/orders/${o}/items`)
    .set(w.as(waiter.token))
    .send({ menuItemId: item.id, quantity: 2 });
  keep('POST /api/pos/orders/:id/items', add.body);
  const send = await http().post(`/api/pos/orders/${o}/send`).set(w.as(waiter.token)).send({});
  keep('POST /api/pos/orders/:id/send', send.body);
  keep(
    'GET /api/pos/orders/:id',
    (await http().get(`/api/pos/orders/${o}`).set(w.as(waiter.token))).body,
  );
  keep(
    'GET /api/menu/availability',
    (await http().get('/api/menu/availability').set(w.as(waiter.token))).body,
  );

  const { orderId, paymentId } = await paidOrder(
    w,
    waiter.token,
    cashier.token,
    table.id,
    item.id,
    20000,
  );
  const refund = await http()
    .post(`/api/pos/orders/${orderId}/refunds`)
    .set(w.as(manager.token))
    .send({ paymentId, amount: 1000, reason: 'shape' });
  keep('POST /api/pos/orders/:id/refunds', refund.body);

  const till = await http()
    .post('/api/tills/open')
    .set(w.as(cashier.token))
    .send({ tillCode: `T9-SH-${w.run}`, openingFloat: 50000 });
  const rec = await http()
    .post(`/api/tills/${till.body.id}/reconcile`)
    .set(w.as(cashier.token))
    .send({ countedCash: 20000, varianceReason: 'shape' });
  keep('POST /api/tills/:id/reconcile', rec.body);
  keep(
    'GET /api/approval-requests',
    (await http().get('/api/approval-requests?scope=all').set(w.as(manager.token))).body,
  );
  keep(
    'GET /api/approval-requests/:id',
    (
      await http()
        .get(`/api/approval-requests/${rec.body.signOff.approvalRequestId}`)
        .set(w.as(manager.token))
    ).body,
  );

  keep(
    'GET /api/stock/levels',
    (await http().get('/api/stock/levels').set(w.as(manager.token))).body,
  );
  keep(
    'GET /api/stock/movements',
    (await http().get('/api/stock/movements').set(w.as(manager.token))).body,
  );
  keep(
    'GET /api/stock/servings-left',
    (await http().get(`/api/stock/servings-left?menuItemId=${item.id}`).set(w.as(manager.token)))
      .body,
  );
  keep('GET /api/stores', (await http().get('/api/stores').set(w.as(manager.token))).body);
  keep('GET /api/to-buy', (await http().get('/api/to-buy').set(w.as(manager.token))).body);
  keep(
    'GET /api/cost-changes',
    (await http().get('/api/cost-changes').set(w.as(manager.token))).body,
  );
  keep(
    'GET /api/payroll/my-slips',
    (await http().get('/api/payroll/my-slips').set(w.as(waiter.token))).body,
  );
  keep('GET /api/areas', (await http().get('/api/areas').set(w.as(manager.token))).body);
  keep('GET /api/handovers', (await http().get('/api/handovers').set(w.as(waiter.token))).body);
  keep('GET /api/auth/me', (await http().get('/api/auth/me').set(w.as(waiter.token))).body);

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
